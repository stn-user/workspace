function throwIfAborted(signal) {
  if (signal.aborted) {
    throw new DOMException("Analyse photo arrêtée.", "AbortError");
  }
}

function validateItems(items) {
  const isIterable = items && typeof items !== "string"
    && (typeof items[Symbol.iterator] === "function"
      || typeof items[Symbol.asyncIterator] === "function");
  if (!Array.isArray(items) && !isIterable) {
    throw new TypeError("Les éléments à analyser doivent être une liste ou une source itérable.");
  }
  const seenIds = new Set();
  function validateItem(item, index) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim()) {
      throw new TypeError(`L'élément ${index + 1} doit avoir un identifiant.`);
    }
    if (seenIds.has(item.id)) {
      throw new TypeError(`Identifiant d'élément en double : ${item.id}.`);
    }
    seenIds.add(item.id);
  }

  if (Array.isArray(items)) {
    for (const [index, item] of items.entries()) {
      validateItem(item, index);
    }
  }
  return seenIds;
}

function throwIfCancelled(shouldCancel) {
  if (shouldCancel()) {
    const error = new Error("Analyse photo arrêtée.");
    error.name = "AbortError";
    error.code = "cancelled";
    throw error;
  }
}

function createAbortAwareIterable(items, signal, shouldCancel) {
  const iterator = typeof items[Symbol.asyncIterator] === "function"
    ? items[Symbol.asyncIterator]()
    : items[Symbol.iterator]();
  if (!iterator || typeof iterator.next !== "function") {
    throw new TypeError("La source d'éléments doit fournir un itérateur valide.");
  }
  let closed = false;
  async function close() {
    if (closed) return { done: true };
    closed = true;
    if (typeof iterator.return !== "function") return { done: true };
    return iterator.return();
  }

  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      try {
        throwIfAborted(signal);
        throwIfCancelled(shouldCancel);
        const result = await iterator.next();
        if (result?.done) closed = true;
        return result;
      } catch (error) {
        try {
          await close();
        } catch (closeError) {
          throw new AggregateError([error, closeError], "La source et sa fermeture ont échoué.");
        }
        throw error;
      }
    },
    return() {
      return close();
    }
  };
}

export async function runFaceAnalysisTask(options = {}) {
  const {
    items,
    totalItems,
    analyzeItem,
    signal,
    onResult,
    onProgress = () => {},
    shouldCancel = () => false
  } = options;
  const seenIds = validateItems(items);
  if (typeof analyzeItem !== "function") {
    throw new TypeError("Un analyseur local doit être fourni.");
  }
  if (!signal || typeof signal.aborted !== "boolean" || typeof signal.addEventListener !== "function") {
    throw new TypeError("Un signal d'annulation doit être fourni.");
  }
  if (typeof onResult !== "function") {
    throw new TypeError("Un récepteur de résultats doit être fourni.");
  }
  if (typeof onProgress !== "function") {
    throw new TypeError("Le suivi de progression doit être une fonction.");
  }
  if (typeof shouldCancel !== "function") {
    throw new TypeError("Le contrôle d'annulation doit être une fonction.");
  }

  const isArray = Array.isArray(items);
  const total = isArray ? items.length : totalItems;
  if (isArray && totalItems !== undefined && totalItems !== items.length) {
    throw new TypeError("Le nombre total déclaré doit correspondre à la liste.");
  }
  if (!isArray && (!Number.isSafeInteger(total) || total < 0)) {
    throw new TypeError("Une source itérable doit déclarer son nombre total d'éléments.");
  }

  const source = isArray ? items : createAbortAwareIterable(items, signal, shouldCancel);
  let completed = 0;
  let itemIndex = 0;
  onProgress({ total, completed, currentItemId: null });
  throwIfAborted(signal);
  throwIfCancelled(shouldCancel);

  for await (const item of source) {
    if (!isArray) {
      if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim()) {
        throw new TypeError(`L'élément ${itemIndex + 1} doit avoir un identifiant.`);
      }
      if (seenIds.has(item.id)) {
        throw new TypeError(`Identifiant d'élément en double : ${item.id}.`);
      }
      seenIds.add(item.id);
    }
    if (completed >= total) {
      throw new RangeError("La source a fourni plus d'éléments que le total déclaré.");
    }
    throwIfAborted(signal);
    throwIfCancelled(shouldCancel);
    const result = await analyzeItem(item, { signal });
    throwIfAborted(signal);
    throwIfCancelled(shouldCancel);
    onResult({ itemId: item.id, result });
    completed += 1;
    itemIndex += 1;
    onProgress({ total, completed, currentItemId: item.id });
  }

  if (completed !== total) {
    throw new RangeError("La source a fourni moins d'éléments que le total déclaré.");
  }
  return { total, completed };
}
