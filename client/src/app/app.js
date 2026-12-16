import React, { useEffect, useRef, useState } from 'react';
import { Provider } from 'react-redux';
import reducers from '../redux/index';
import { message } from 'antd';
import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { handleAuthDetails, handleAxiosObject } from './helperMethods';
import { HIRouter } from '../pages';
import './app.scss';
import './app-print.scss';
import qs from 'qs';
import ErrorBoundry from '../errorBoundry/ErrorBoundry';
import HIAxios from './HiAxios';
import I18nProvider from '../i18n/I18nProvider';
import ThemeProvider from '../theme/ThemeProvider';
import ThemeIdentitySync from '../theme/ThemeIdentitySync';
import i18n from '../i18n';
import { normalizeLanguage } from '../i18n/direction';
import {
  ReportModelSchemaPage,
  isReportModelSchemaRoute,
} from '../components/common/report-modal/ReportModelSchemaPage';
import {
  HcrModelSchemaPage,
  isHcrModelSchemaRoute,
} from '../components/common/report-modal/HcrModelSchemaPage';

// The --ant-primary-color / --ant-primary-color-hover overrides that used to be
// set here (from "337ab7") had no visible effect with the static antd.css.
// antd.variable.css now reads those variables, so setting them would recolor
// the Light theme; primary colors are owned by src/theme (ConfigProvider.config).

const App = ({ auth, report, baseURL, intial_hreport_state, locale }) => {
  const [isAuthDetailsCheck, setIsAuthDetailsCheck] = useState(false);
  const queryString = window.location.hash?.split('?')[1] || '';
  let parameters = qs.parse(queryString);
  let { authToken, ...rest } = parameters;

  useEffect(() => {
    const requestedLocale = locale || parameters?.locale || parameters?.lang;
    if (requestedLocale) {
      const normalized = normalizeLanguage(requestedLocale);
      if (i18n.language !== normalized) {
        i18n.changeLanguage(normalized);
      }
    }
  }, [locale, parameters?.locale, parameters?.lang]);
  // if (authToken && authToken.startsWith("Bearer")) {
  //   auth = { type: "jwt", authToken: authToken, embedMode: false, rest };
  //   report = { dir: rest.dir, file: rest.file };
  // }

  const store = configureStore({
    reducer: reducers,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: {
          extraArgument: (dispatch, successNotification) => {
            return new HIAxios(auth, baseURL, dispatch, successNotification);
          },
        },
        immutableCheck: false, // if a payload of action is too long/heavy then it was causing slows down issue in development mode so set it to false , in production mode it is by default false
        serializableCheck: false, // if a payload of action is too long/heavy then it was causing slows down issue in development mode so set it to false , in production mode it is by default false
      }),
    preloadedState: {
      hreport: intial_hreport_state,
    },
    devTools: {
      serialize: {
        options: {
          undefined: true,
          function: function (fn) {
            return fn.toString();
          },
        },
      },
    },
  });

  if (process.env.NODE_ENV === 'development') {
    window.store = store;
  }

  message.config({
    duration: 2,
    // top: 500,
  });

  const isReportSchemaViewerRoute = isReportModelSchemaRoute();
  const isHcrSchemaViewerRoute = isHcrModelSchemaRoute();
  const isSchemaViewerRoute =
    isReportSchemaViewerRoute || isHcrSchemaViewerRoute;

  useEffect(() => {
    if (isSchemaViewerRoute) return;
    if (auth && auth.embedMode === false) {
      setIsAuthDetailsCheck(true);
    } else {
      setIsAuthDetailsCheck(handleAuthDetails({ auth, report }));
    }
  }, [isSchemaViewerRoute]);

  if (isSchemaViewerRoute) {
    // Same theme state as the rest of the app (live theme changes included).
    return (
      <ThemeProvider>
        <ReportModelSchemaPage />
      </ThemeProvider>
    );
  }

  return isAuthDetailsCheck ? (
    <ThemeProvider>
      <I18nProvider>
        <DndProvider backend={HTML5Backend}>
          <Provider store={store}>
            <ThemeIdentitySync />
            <ErrorBoundry>
              <HIRouter report={report} auth={auth} />
            </ErrorBoundry>
          </Provider>
        </DndProvider>
      </I18nProvider>
    </ThemeProvider>
  ) : (
    <></>
  );
};

export default App;
