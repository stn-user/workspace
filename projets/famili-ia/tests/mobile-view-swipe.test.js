import test from "node:test";
import assert from "node:assert/strict";
import {
  installMobileViewSwipe,
  isSmartphoneScreen,
  PRIMARY_NAV_VIEWS,
  resolveSwipeDestination
} from "../mobile-view-swipe.js";

class EventRoot {
  listeners = new Map();

  constructor(hasDocument = true) {
    this.hasDocument = hasDocument;
    if (hasDocument) this.ownerDocument = new EventRoot(false);
  }

  addEventListener(type, listener, options = {}) {
    this.listeners.set(`${type}:${Boolean(options.capture)}`, listener);
  }

  removeEventListener(type, listener, options = {}) {
    const key = `${type}:${Boolean(options.capture)}`;
    if (this.listeners.get(key) === listener) this.listeners.delete(key);
  }

  contains(element) {
    return element.root === this;
  }

  dispatch(type, values) {
    this.listeners.get(`${type}:false`)?.({ ...values });
  }

  dispatchCapture(type, values) {
    this.listeners.get(`${type}:true`)?.({ ...values });
  }
}

function createTarget(root, { excluded = false, horizontalOverflow = false } = {}) {
  const element = {
    nodeType: 1,
    root,
    parentElement: root,
    horizontalOverflow,
    scrollWidth: horizontalOverflow ? 500 : 100,
    clientWidth: 100,
    closest: () => excluded ? {} : null
  };
  return element;
}

function swipe(root, target, fromX, fromY, toX, toY, identifier = 1) {
  const touch = (clientX, clientY) => ({
    identifier,
    clientX,
    clientY
  });
  const touchEvent = (clientX, clientY, touches) => ({
    target,
    touches,
    changedTouches: [touch(clientX, clientY)]
  });
  root.dispatch("touchstart", touchEvent(fromX, fromY, [touch(fromX, fromY)]));
  root.dispatch("touchend", touchEvent(toX, toY, []));
}

test("les cinq destinations suivent l’ordre du menu et les extrémités ne bouclent pas", () => {
  assert.deepEqual(PRIMARY_NAV_VIEWS, ["accueil", "recherche", "famille", "maison", "alertes"]);
  assert.equal(resolveSwipeDestination("accueil", -100, 0), "recherche");
  assert.equal(resolveSwipeDestination("recherche", -100, 0), "famille");
  assert.equal(resolveSwipeDestination("recherche", 100, 0), "accueil");
  assert.equal(resolveSwipeDestination("accueil", 100, 0), null);
  assert.equal(resolveSwipeDestination("alertes", -100, 0), null);
  assert.equal(resolveSwipeDestination("vos-donnees", -100, 0), null);
  assert.equal(resolveSwipeDestination("detail", -100, 0), null);
});

test("le geste doit dépasser le seuil et être nettement horizontal", () => {
  assert.equal(resolveSwipeDestination("accueil", -71, 0), null);
  assert.equal(resolveSwipeDestination("accueil", -100, 80), null);
  assert.equal(resolveSwipeDestination("accueil", -100, 20), "recherche");
});

test("le swipe est limité aux écrans de smartphone", () => {
  assert.equal(isSmartphoneScreen({ width: 390, height: 844 }), true);
  assert.equal(isSmartphoneScreen({ width: 844, height: 390 }), true);
  assert.equal(isSmartphoneScreen({ width: 800, height: 1280 }), false);
  assert.equal(isSmartphoneScreen({ width: 0, height: 0 }), false);
});

test("l'installation ignore le Web, les contrôles et les zones à défilement horizontal", () => {
  const root = new EventRoot();
  const destinations = [];
  let enabled = false;
  let currentView = "accueil";
  let selectionCollapsed = true;
  installMobileViewSwipe({
    root,
    isEnabled: () => enabled,
    getCurrentView: () => currentView,
    navigate: view => destinations.push(view),
    getSelection: () => ({ isCollapsed: selectionCollapsed }),
    getStyle: element => ({ overflowX: element.horizontalOverflow ? "auto" : "visible" })
  });

  swipe(root, createTarget(root), 250, 100, 150, 100);
  assert.deepEqual(destinations, []);

  enabled = true;
  swipe(root, createTarget(root, { excluded: true }), 250, 100, 150, 100);
  swipe(root, createTarget(root, { horizontalOverflow: true }), 250, 100, 150, 100);
  assert.deepEqual(destinations, []);

  selectionCollapsed = false;
  swipe(root, createTarget(root), 250, 100, 150, 100);
  selectionCollapsed = true;
  swipe(root, createTarget(root), 250, 100, 150, 100);
  assert.deepEqual(destinations, ["recherche"]);

  currentView = "recherche";
  swipe(root, createTarget(root), 100, 100, 100, 220);
  assert.deepEqual(destinations, ["recherche"]);

  root.dispatch("touchstart", {
    target: createTarget(root),
    touches: [{ identifier: 2, clientX: 100, clientY: 100 }],
    changedTouches: [{ identifier: 2, clientX: 100, clientY: 100 }]
  });
  root.ownerDocument.dispatchCapture("touchstart", {
    touches: [
      { identifier: 2, clientX: 100, clientY: 100 },
      { identifier: 3, clientX: 120, clientY: 100 }
    ]
  });
  root.dispatch("touchend", {
    touches: [],
    changedTouches: [{ identifier: 2, clientX: 0, clientY: 100 }]
  });
  assert.deepEqual(destinations, ["recherche"]);

  root.dispatch("touchstart", {
    target: createTarget(root),
    touches: [{ identifier: 4, clientX: 100, clientY: 100 }],
    changedTouches: [{ identifier: 4, clientX: 100, clientY: 100 }]
  });
  root.dispatch("touchcancel", {
    changedTouches: [{ identifier: 4, clientX: 100, clientY: 100 }]
  });
  root.dispatch("touchend", {
    touches: [],
    changedTouches: [{ identifier: 4, clientX: 0, clientY: 100 }]
  });
  assert.deepEqual(destinations, ["recherche"]);
});
