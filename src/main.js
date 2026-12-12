import { mount } from 'svelte';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/courier-prime/latin-400-italic.css';
import '@fontsource/courier-prime/latin-700-italic.css';
import './app.css';
import Studio from './routes/+page.svelte';

mount(Studio, { target: document.getElementById('app') });
