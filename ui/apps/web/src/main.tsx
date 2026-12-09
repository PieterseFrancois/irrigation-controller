// SPDX-License-Identifier: MIT
import { render } from 'preact';
import './styles.css';
import { App } from './app';
import { store } from './store';

store.start();
render(<App />, document.getElementById('app')!);
