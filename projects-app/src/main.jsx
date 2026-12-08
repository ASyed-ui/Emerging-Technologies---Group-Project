import React from 'react';
import {createRoot} from 'react-dom/client';
import ProjectsPage from './ProjectsPage.jsx';
import './styles.css';
// Standalone remote is intentionally a preview; full workflow gets the single client from the Shell.
createRoot(document.getElementById('root')).render(<React.StrictMode><section className="pj-standalone"><h1>Projects micro-frontend</h1><p>This is the remote entry. Open <a href="http://localhost:3000/#/projects">the DevPilot Shell</a> for the authenticated workflow.</p></section></React.StrictMode>);
