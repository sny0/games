'use strict';
// Nintendo Switch 2 Pro over USB. See native/README.md for the wire formats.
// The HID interface is read-only. The separate vendor interface is only used
// if a user chooses to start a silent controller.
(() => {
  const filter = {vendorId:0x057e, productId:0x2069};
  const matches = d => d && d.vendorId === filter.vendorId && d.productId === filter.productId;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  class Decoder {
    constructor() {
      this.x = this.y = 2048;
      this.stick = 0;
      this.centered = false;
    }
    axis(value, negative, positive) {
      const threshold = (this.stick & (negative | positive)) ? 425 : 625;
      return value < -threshold ? negative : value > threshold ? positive : 0;
    }
    decode(id, data) {
      if ((id !== 9 && id !== 5) || data.byteLength < 63) return null;
      // WebHID strips the report ID, unlike ReadFile on Windows.
      const pro = id === 9;
      const face = data.getUint8(pro ? 2 : 4);
      const hat = data.getUint8(pro ? 3 : 6);
      const mid = data.getUint8(5);
      const dir = ((hat & (pro ? 4 : 8)) ? 1 : 0) |
        ((hat & (pro ? 2 : 4)) ? 2 : 0) | ((hat & (pro ? 8 : 2)) ? 4 : 0) |
        ((hat & 1) ? 8 : 0);
      const i = pro ? 5 : 10;
      const x = data.getUint16(i, true) & 4095;
      const y = data.getUint16(i+1, true) >> 4;
      if (!this.centered && Math.abs(x-2048) <= 248 && Math.abs(y-2048) <= 248) {
        this.x = x;
        this.y = y;
        this.centered = true;
      }
      this.stick = this.axis(x-this.x,1,2) | this.axis(y-this.y,8,4);
      // Keep the same bit order as native/pro2_report.h, including guide-only keys.
      return (dir || this.stick) |
        ((face & (pro ? 1 : 4)) ? 16 : 0) | ((face & (pro ? 2 : 8)) ? 32 : 0) |
        ((pro ? face & 64 : mid & 2) ? 64 : 0) | ((pro ? hat & 64 : mid & 1) ? 128 : 0) |
        ((face & (pro ? 16 : 64)) ? 256 : 0) | ((face & (pro ? 8 : 2)) ? 512 : 0) |
        ((face & (pro ? 4 : 1)) ? 1024 : 0) | ((hat & (pro ? 16 : 64)) ? 2048 : 0) |
        ((face & (pro ? 32 : 128)) ? 4096 : 0);
    }
  }

  async function startStream(device, needed) {
    if (!matches(device) || !needed()) return;
    await device.open();
    try {
      if (!device.configuration) await device.selectConfiguration(1);
      const port = device.configuration.interfaces.find(i => i.interfaceNumber === 1);
      const alt = port?.alternate;
      if (alt?.interfaceClass !== 255 || !['in','out'].every(dir =>
        alt.endpoints.some(e => e.type === 'bulk' && e.direction === dir && e.endpointNumber === 2))) {
        throw new Error('Command interface unavailable');
      }
      await device.claimInterface(1);
      // Volatile report mode and stream start only. Never change pairing or calibration.
      for (const bytes of [[3,145,0,10,0,4,0,0,9,0,0,0],
                           [3,145,0,13,0,8,0,0,1,0,255,255,255,255,255,255]]) {
        if (!needed()) return;
        const sent = await Promise.race([device.transferOut(2,Uint8Array.from(bytes)),wait(1000)]);
        if (sent?.status !== 'ok' || sent.bytesWritten !== bytes.length) throw new Error('USB write failed');
        // An ACK is optional. Only valid HID reports establish a live connection.
        await Promise.race([device.transferIn(2,64).catch(()=>{}),wait(110)]);
      }
    } finally {
      // close() also releases the interface and cancels any pending reads.
      await device.close().catch(()=>{});
    }
  }

  class Hub {
    constructor(hid, usb, changed) {
      this.hid = hid;
      this.usb = usb;
      this.changed = changed;
      this.slots = [null,null];
      this.enabled = false;
      this.epoch = 0;
      if (!hid) return;
      hid.addEventListener('disconnect', e => {
        const i = this.slots.findIndex(s => s?.device === e.device);
        if (i >= 0) this.remove(i);
      });
      hid.addEventListener('connect', e => {
        if (this.enabled && matches(e.device)) this.attach(e.device);
      });
    }
    async restore() {
      if (!this.hid) return;
      const epoch = this.epoch;
      const allowed = await this.hid.getDevices();
      if (epoch !== this.epoch) return;
      this.enabled = true;
      for (const device of allowed.filter(matches)) this.attach(device);
    }
    async choose() {
      const epoch = this.epoch;
      const devices = await this.hid.requestDevice({filters:[filter]});
      if (epoch !== this.epoch || !devices.some(matches)) return false;
      this.enabled = true;
      for (const device of devices.filter(matches)) this.attach(device);
      return true;
    }
    async attach(device) {
      let i = this.slots.findIndex(s => s?.device === device);
      if (i !== -1) {
        if (this.slots[i].status !== 5) return;
        this.remove(i);
      }
      i = this.slots.indexOf(null);
      if (i === -1) return;
      const decoder = new Decoder();
      const slot = {device, status:1, held:0, edges:0, last:performance.now()};
      this.slots[i] = slot;
      const present = () => this.slots[i] === slot;
      slot.input = event => {
        if (!present()) return;
        const mask = decoder.decode(event.reportId, event.data);
        if (mask === null) return;
        slot.last = performance.now();
        slot.edges |= mask & ~slot.held;
        slot.held = mask;
        if (slot.status !== 2) {
          slot.status = 2;
          this.changed();
        }
      };
      this.changed();
      device.addEventListener('inputreport', slot.input);
      try {
        if (!device.opened) await device.open();
        if (!present()) {
          if (!this.slots.some(s => s?.device === device)) await device.close();
          return;
        }
        slot.timer = setInterval(() => {
          if (!present() || slot.status > 2 || performance.now()-slot.last < (slot.status === 1 ? 600 : 1000)) return;
          slot.status = 4;
          slot.edges = slot.held = 0;
          this.changed();
        },150);
      } catch {
        if (present()) {
          slot.status = 5;
          this.changed();
        }
      }
    }
    async wake() {
      const silent = this.slots.find(s => s?.status === 4);
      if (!silent) return;
      const device = await this.usb.requestDevice({filters:[filter]});
      const needed = () => this.slots.includes(silent) && silent.status === 4;
      await startStream(device, needed);
      await wait(600);
      if (needed()) throw new Error('No input');
    }
    owns(index) {
      // Godot can replace the name of mapped controllers with "Standard Gamepad".
      // Check the browser's original ID before using Gamepad and WebHID together.
      if (!this.slots.some(Boolean)) return false;
      try {
        const id = navigator.getGamepads?.()[index]?.id || '';
        return /switch\s*2\s*pro|057e[^a-f0-9]*?(?:product:\s*)?2069/i.test(id);
      } catch { return false; }
    }
    poll(i) {
      const slot = this.slots[i];
      if (!slot) return 0;
      // A Number is exact here (35 bits). JS bitwise shifts truncate at 32.
      const result = slot.status * 4294967296 + slot.edges * 65536 + slot.held;
      slot.edges = 0;
      return result;
    }
    clearEdges() {
      for (const slot of this.slots) if (slot) slot.edges = 0;
    }
    remove(i) {
      const slot = this.slots[i];
      if (!slot) return;
      this.slots[i] = null;
      clearInterval(slot.timer);
      slot.device.removeEventListener('inputreport', slot.input);
      if (slot.device.opened) slot.device.close().catch(()=>{});
      this.changed();
    }
    stop() {
      this.epoch++;
      this.enabled = false;
      this.remove(0);
      this.remove(1);
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {Decoder, Hub};
  else window.MaaiPro2Hub = Hub;
})();
