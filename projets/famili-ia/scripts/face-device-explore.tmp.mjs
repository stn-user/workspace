import { connect, sleep } from "./face-device-lib.mjs";

const cdp = await connect();
await sleep(2500);
await cdp.evaluate(`location.hash = "#/famille"`);
await sleep(1200);
await cdp.evaluate(`document.querySelector("#manage-family-btn").click()`);
await sleep(800);
console.log(await cdp.evaluate(`JSON.stringify({
  openDialogs: [...document.querySelectorAll("dialog[open]")].map(d => d.id),
  buttons: [...document.querySelectorAll("dialog[open] button, #view-famille button")].filter(b => b.offsetParent !== null).map(b => (b.id || "") + "|" + b.textContent.trim().slice(0, 40)),
  members: document.querySelector("#member-list")?.innerText,
  importInput: [...document.querySelectorAll('input[type=file]')].map(i => i.id + ":" + i.accept)
}, null, 1)`));
cdp.close();
