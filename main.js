import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/app.css';
import { mountJusticeHammerApp } from './app.js';

const appContainer = document.getElementById('app');
if (appContainer) {
  mountJusticeHammerApp(appContainer);
}
