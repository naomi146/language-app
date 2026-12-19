import App from './App.js';

const root = document.getElementById('root');
if (root) {
  root.textContent = '';
  ReactDOM.createRoot(root).render(<App />);
}
