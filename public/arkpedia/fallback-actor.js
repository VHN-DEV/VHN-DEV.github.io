// SPDX-License-Identifier: GPL-3.0-or-later
// Minimal battlefield marker for records whose chibi skeleton is absent from the SD snapshot.
// Keeps the simulation playable while the original artwork streams in (or stays unavailable).
// The marker carries the record's name, so a device or an enemy without artwork is still told apart:
// a round marker is a unit, a diamond is a stage device.
const P = globalThis.PIXI;

const DEVICE_ID = /^(device:)?trap_/;
const COLORS = { neutral: [0xd1c58c, 0x655d3c], enemy: [0xd16a6a, 0x6e2d2d], ally: [0x63c7ef, 0x235c73] };

export class FallbackActor {
  /** `tone` overrides the side colour (a tile-bound device is coloured by what it does). */
  constructor(unit, { tone = null } = {}) {
    this.spine = new P.Container();
    this.spine.sortableChildren = true;
    this.body = new P.Graphics();
    this.ring = new P.Graphics();
    this.device = DEVICE_ID.test(String(unit.defId ?? ''));
    this.tone = tone;
    this.label = new P.Text(String(unit.name ?? unit.def?.name ?? ''), {
      fontFamily: 'system-ui, sans-serif', fontSize: 104, fontWeight: '600', fill: 0xf2f6f6, align: 'center',
      stroke: 0x10181c, strokeThickness: 22, lineJoin: 'round', wordWrap: true, wordWrapWidth: 900, lineHeight: 112,
    });
    this.label.anchor.set(.5, 0);
    this.label.position.set(0, this.device ? 205 : 285);
    this.label.visible = !!this.label.text;
    this.spine.addChild(this.body, this.ring, this.label);
    this.setSide(unit.side);
    this.gaugeHeight = 38;
    this.mode = 'idle';
  }
  setSide(side) {
    if (this.side === side) return;
    this.side = side;
    const body = this.body;
    const [light, shade] = COLORS[side] ?? COLORS.ally;
    const color = this.tone ?? light, dark = this.tone ? 0x1d282d : shade;
    body.clear();
    if (this.device) {
      // A device is a diamond, smaller than a unit so it does not hide the tile it stands on.
      const diamond = r => [0, -r, r, 0, 0, r, -r, 0];
      body.beginFill(dark, 0.95).lineStyle(20, color, 1).drawPolygon(diamond(170)).endFill();
      body.lineStyle(0).beginFill(color, 0.9).drawPolygon(diamond(88)).endFill();
      return;
    }
    body.beginFill(dark, 0.95).lineStyle(22, color, 1).drawCircle(0, 0, 240).endFill();
    body.beginFill(color, 0.85).drawCircle(0, 0, 170).endFill();
  }
  /** How full a charging device is, 0 to 1; null hides the ring. */
  setCharge(charge) {
    if (charge === this.charge) return;
    this.charge = charge;
    this.ring.clear();
    if (charge == null) return;
    const start = -Math.PI / 2;
    this.ring.lineStyle(26, 0x10181c, 0.7).arc(0, 0, 228, 0, Math.PI * 2);
    if (charge > 0) this.ring.lineStyle(26, this.tone ?? 0xffd27a, 1).moveTo(0, -228).arc(0, 0, 228, start, start + Math.PI * 2 * charge);
  }
  deploy() {}
  attack() {} // a marker has no attack clip; the renderer calls this for every attack event
  update() {
    // The renderer mirrors a unit that faces left; its name must still read left to right.
    this.label.scale.x = this.spine.scale.x < 0 ? -1 : 1;
  }
  die() {}
  setBase() {}
  setSkill() {}
  setRegularSkin() {}
  setRegularVisual() {}
  destroy() { this.spine.destroy({ children: true }); }
}
