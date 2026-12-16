import { ServicePicker } from './ServicePicker';
import { TargetBox } from './TargetBox';
import { ToolsRow } from './ToolsRow';
import { WhatFilter } from './WhatFilter';

export function ControlPanel() {
  return (
    <form className="panel" id="controls" aria-label="Controls" onSubmit={(e) => e.preventDefault()}>
      <ServicePicker />
      <WhatFilter />
      <TargetBox />
      <ToolsRow />
    </form>
  );
}
