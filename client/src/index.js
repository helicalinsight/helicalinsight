import "./utils/polyfill/url";
import "./i18n";
import ReactDOM from 'react-dom';
import React from 'react';
// antd 4 "variable" build: same default look as antd.css, but its primary and
// status colors are CSS variables that ConfigProvider.config can change at
// runtime (used by src/theme).
import 'antd/dist/antd.variable.css';
import "./theme";
import 'leaflet/dist/leaflet.css';
import App from './app/app';

if (document.getElementById('root')) {
	ReactDOM.render(<App />, document.getElementById('root'));
}

window.unMountRootComponent = (elementId) => {
	ReactDOM.unmountComponentAtNode(document.getElementById(elementId));
};
export const embed = ({ auth, report, elementId, baseURL, locale, lang }) => {
	document.getElementById(elementId) &&
		ReactDOM.render(
			<App auth={auth} report={report} baseURL={baseURL} elementId={elementId} locale={locale || lang} />,
			document.getElementById(elementId)
		);
};

window.embed = embed
