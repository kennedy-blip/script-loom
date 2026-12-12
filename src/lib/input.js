// Poll standardized gamepad layout. Buttons are edge-triggered; analog
// triggers integrate fractional speed changes independently of frame rate.
export function controller({toggle, adjust, eye, connected}) {
  let last=[], fraction=0, hadPad=false;
  return function poll(pad, dt) {
    if (!!pad!==hadPad) { hadPad=!!pad; connected(hadPad); }
    if (!pad) { last=[]; fraction=0; return; }
    const pressed = i=>!!pad.buttons[i]?.pressed;
    if (pressed(0)&&!last[0]) toggle();
    if (pressed(12)&&!last[12]) eye(-3);
    if (pressed(13)&&!last[13]) eye(3);
    const force = (pad.buttons[7]?.value||0) - (pad.buttons[6]?.value||0);
    fraction+=force*dt*80;
    const change=Math.trunc(fraction);
    if (change) { adjust(change);fraction-=change; }
    last=pad.buttons.map(button=>button.pressed);
  };
}
export function pedals(event, map, toggle, adjust) {
  const { code }=event;
  if (code===map.toggle || code==='MediaPlayPause') { if(!event.repeat) toggle(); }
  else if (code===map.faster) adjust(10);
  else if (code===map.slower) adjust(-10);
  else return false;
  return true;
}
