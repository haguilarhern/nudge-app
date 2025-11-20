import React from 'react';
import ReactDOM from 'react-dom';
import './tailwind.css'; // <--- This must match your filename exactly!
import App from './App';

ReactDOM.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
  document.getElementById('root')
);
