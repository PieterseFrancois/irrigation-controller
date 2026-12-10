// SPDX-License-Identifier: MIT
import { controller } from '../lib/controller';
import { createStore } from './store';

export * from './lastStarts';
export * from './resource';
export * from './store';

/** The one store for the running app. Call store.start() once at start-up. */
export const store = createStore(controller);
