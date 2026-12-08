import React from 'react';
import {createRoot} from 'react-dom/client';
import {ApolloProvider} from '@apollo/client/react';
import {client} from './client.js';
import App from './App.jsx';
import './style.css';
createRoot(document.getElementById('root')).render(<React.StrictMode><ApolloProvider client={client}><App/></ApolloProvider></React.StrictMode>);
