import { StrictMode } from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App.tsx';

console.log("main.tsx is executing!");
const rootElement = document.getElementById('root');

if (rootElement) {
  // @ts-ignore
  ReactDOM.render(
    <StrictMode>
      <App />
    </StrictMode>,
    rootElement
  );
  console.log("React ReactDOM.render called.");
} else {
  console.error("Failed to find the root element");
}
