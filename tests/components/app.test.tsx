import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';

function setup() {
  const user = userEvent.setup();
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(<App />);
  return { user, writeText };
}

const svcButton = (name: RegExp) => within(screen.getByRole('group', { name: 'Services' })).getByRole('button', { name });

async function smbAnonWithTarget(user: ReturnType<typeof userEvent.setup>) {
  await user.click(svcButton(/^SMB/));
  await user.type(screen.getByLabelText('IP/host'), '10.10.10.5');
  // debounced 150 ms
  await waitFor(() => expect(document.getElementById('smb')).toHaveTextContent('smbclient -N -L //10.10.10.5'));
}

describe('the tool page', () => {
  it('starts with the welcome box', () => {
    setup();
    expect(screen.getByText(/Pick a service above/)).toBeInTheDocument();
    expect(screen.getByText('Tip of the day')).toBeInTheDocument();
  });

  it('SMB + anonymous + target IP shows filled-in commands', async () => {
    const { user } = setup();
    await smbAnonWithTarget(user);
    const section = document.getElementById('smb')!;
    expect(section).toHaveTextContent('smbclient -N -L //10.10.10.5');
    expect(section).toHaveTextContent('sudo nmap -sV -sC -p 139,445 10.10.10.5');
    // credential steps are collapsed, not removed
    expect(within(section).getByText(/steps? need credentials/)).toBeInTheDocument();
    expect(document.getElementById('smb-where-else')).toBeNull();
    expect(screen.getByText(/1 service · \d+ steps/)).toBeInTheDocument();
  });

  it('copies one command exactly', async () => {
    const { user, writeText } = setup();
    await smbAnonWithTarget(user);
    const step = document.getElementById('smb-list-shares')!;
    await user.click(within(step).getByRole('button', { name: 'copy smbclient command' }));
    expect(writeText).toHaveBeenCalledWith('smbclient -N -L //10.10.10.5');
    expect(await within(step).findByText('[copied]')).toBeInTheDocument();
  });

  it('copy all joins steps with comment headers', async () => {
    const { user, writeText } = setup();
    await smbAnonWithTarget(user);
    await user.click(screen.getByRole('button', { name: '[copy all]' }));
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain('# ── SMB · [2] List the shares (null, then guest) ──\n');
    expect(text).toContain('smbclient -N -L //10.10.10.5');
    expect(text).not.toContain('{{');
  });

  it('tool tabs switch the commands shown', async () => {
    const { user } = setup();
    await smbAnonWithTarget(user);
    const step = document.getElementById('smb-list-shares')!;
    await user.click(within(step).getByRole('tab', { name: 'nxc' }));
    expect(step).toHaveTextContent("nxc smb 10.10.10.5 -u '' -p '' --shares");
    expect(within(step).getByRole('tab', { name: 'nxc' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows placeholders for empty fields and quotes passwords', async () => {
    const { user } = setup();
    await user.click(svcButton(/^SMB/));
    expect(document.getElementById('smb')).toHaveTextContent('smbclient -N -L //<target>');
    await user.click(screen.getByLabelText('User + password'));
    await user.type(screen.getByLabelText('IP/host'), '10.10.10.5');
    await user.type(screen.getByLabelText('User', { selector: 'input' }), 'alice');
    await user.type(screen.getByLabelText('Pass', { selector: 'input' }), "it's");
    await waitFor(() =>
      expect(document.getElementById('smb-list-shares-auth')).toHaveTextContent("nxc smb 10.10.10.5 -u alice -p 'it'\\''s' --shares"),
    );
  });

  it('an invalid target gets a red border and renders as <target>', async () => {
    const { user } = setup();
    await user.click(svcButton(/^SMB/));
    await user.type(screen.getByLabelText('IP/host'), '$(id)');
    await waitFor(() => expect(screen.getByLabelText('IP/host')).toHaveAttribute('aria-invalid', 'true'));
    expect(document.getElementById('smb')).toHaveTextContent('//<target>');
    expect(document.getElementById('smb')).not.toHaveTextContent('$(id)');
  });

  it('compact mode hides "What it is" and details, and nothing else', async () => {
    const { user } = setup();
    await smbAnonWithTarget(user);
    const section = document.getElementById('smb')!;
    const before = within(section).getAllByRole('button').length;
    expect(within(section).getByText('What it is')).toBeInTheDocument();
    expect(section.querySelector('.details')).not.toBeNull();
    await user.click(screen.getByLabelText('explanations'));
    expect(within(section).queryByText('What it is')).toBeNull();
    expect(within(section).queryByText('How it works')).toBeNull();
    expect(section.querySelector('.details')).toBeNull();
    // commands, why lines and buttons are still there
    expect(section).toHaveTextContent('smbclient -N -L //10.10.10.5');
    expect(section.querySelectorAll('.why').length).toBeGreaterThan(0);
    expect(within(section).getAllByRole('button').length).toBe(before);
  });

  it('search + Enter on a port selects the service', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Search'), '993{Enter}');
    expect(svcButton(/^IMAP/)).toHaveAttribute('aria-pressed', 'true');
  });

  it('selects one service at a time', async () => {
    const { user } = setup();
    await user.click(svcButton(/^FTP/));
    await user.click(svcButton(/^IMAP/));
    expect(svcButton(/^FTP/)).toHaveAttribute('aria-pressed', 'false');
    expect(svcButton(/^IMAP/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/1 service · \d+ steps/)).toBeInTheDocument();
  });

  it('greys out What buttons and tools the service has no steps for', async () => {
    const { user } = setup();
    const what = () => screen.getByRole('group', { name: 'What do you want to do' });
    expect(within(what()).getByRole('button', { name: 'Upload' })).toBeEnabled();
    await user.click(svcButton(/^DNS/));
    expect(within(what()).getByRole('button', { name: 'Upload' })).toBeDisabled();
    expect(within(what()).getByRole('button', { name: 'Scan' })).toBeEnabled();
    await user.click(within(what()).getByRole('button', { name: 'Scan' }));
    const tools = screen.getByRole('group', { name: 'Preferred tools' });
    expect(within(tools).getByRole('button', { name: 'nmap' })).toBeEnabled();
    expect(within(tools).getByRole('button', { name: 'dnsenum' })).toBeDisabled();
  });

  it('writes the selection to the fragment, never the password', async () => {
    const { user } = setup();
    await user.click(svcButton(/^SMB/));
    await user.click(screen.getByLabelText('User + password'));
    await user.type(screen.getByLabelText('Pass', { selector: 'input' }), 'S3cretPassw0rd');
    await act(() => new Promise((r) => setTimeout(r, 200)));
    expect(window.location.hash).toContain('s=smb');
    expect(window.location.hash).not.toContain('S3cret');
    expect(JSON.stringify({ ...window.sessionStorage, ...window.localStorage })).not.toContain('S3cret');
  });
});
