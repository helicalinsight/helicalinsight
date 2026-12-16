import { v4 as uuidv4 } from "uuid";
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";

jest.setTimeout(30000);

const __originalFetch = global.fetch;
global.fetch = jest.fn((url, ...rest) => {
    const urlStr = String(url);
    if (urlStr.includes('.wasm') || urlStr.includes('muze')) {
        return new Promise(() => { });
    }
    return __originalFetch ? __originalFetch(url, ...rest) : Promise.reject(new Error('fetch not available'));
});
afterAll(() => {
    global.fetch = __originalFetch;
});
const reducers = require('../../../redux').default;
const Filters = require("../../../components/hi-reports/hi-editing-area/components/filters/filters").default;
const { hiMockAxios } = require('../../../app/mock-axios');
const actionTypes = require("../../../redux/actions/actionTypes").default;
const { openMetadata } = require("../../../components/hi-reports/utils/base");
const { createFilter } = require("../../../redux/actions/hreport.actions");

const flushPromises = () => new Promise(setImmediate);

const App = (props) => {
    let { store, ...rest } = props
    return (
        <DndProvider backend={HTML5Backend}>
            <Provider store={store}>
                <Filters {...rest} />
            </Provider>
        </DndProvider>
    );
};

describe("instant.dashboard.filter mode", () => {
    const store = configureStore({
        reducer: reducers,
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({
                thunk: {
                    extraArgument: hiMockAxios
                },
                immutableCheck: false,
                serializableCheck: false,
            }),
    });
    const dispatch = store.dispatch
    const getState = store.getState

    test("collapsed shows label only, hover reveals search + ALL, expanded keeps tools", async () => {
        let reportId = uuidv4()
        dispatch({ type: actionTypes.LOAD_INTIAL_REPORT, payload: { reportId } })
        await flushPromises(openMetadata({ location: "naresh", metadataFileName: "Metadata_1.metadata" }, dispatch))
        let { metadata } = getState().hreport.present.reports[0]
        let table = metadata.tables["meeting_details"]
        let column = table.columns["client_name"]
        dispatch(createFilter({ column, table, from: "metadata" }))
        const { container } = render(<App store={store} reportId={reportId} mode="instant.dashboard.filter" />)

        // minimalist tile: instant class present, card background kept (not transparent)
        const card = container.querySelector(".filter-instant-dashboard-filter")
        expect(card).toBeTruthy()
        expect(card.style.background).not.toBe("transparent")
        // no border applied on the filter in this mode
        expect(card.classList.contains("ant-card-bordered")).toBe(false)

        // no expand caret icon in this mode; a freshly created filter starts
        // expanded, so collapse it by clicking the label
        expect(screen.queryByTestId(/client_name-filter-toggle/i)).toBeFalsy()
        fireEvent.click(screen.queryByTestId(/hr-filter-label-client_name/i))

        // collapsed: only the label text, no search icon / ALL tools, no FILTERS heading
        expect(screen.queryByTestId(/hr-filter-label-client_name/i)).toBeTruthy()
        // label has no background color (transparent Tag); the text itself
        // carries the themed header color (default #337ab7)
        expect(screen.queryByTestId(/hr-filter-label-client_name/i).style.color).toBe("rgb(51, 122, 183)")
        expect(container.querySelector(".filter-label-instant-dashboard").style.backgroundColor).toBe("")
        expect(screen.queryByTestId(/filters-search-icon/i)).toBeFalsy()
        expect(screen.queryByTestId(/client_name-all-btn/i)).toBeFalsy()
        expect(screen.queryByTestId("filters-apply-btn")).toBeFalsy()

        // read-only in this mode: double-click does not open rename
        fireEvent.doubleClick(screen.queryByTestId(/hr-filter-label-client_name/i))
        expect(screen.queryByTestId(/filter-rename-input-client_name/i)).toBeFalsy()

        // hover reveals the associated tools
        fireEvent.mouseOver(card)
        expect(screen.queryByTestId(/filters-search-icon/i)).toBeTruthy()
        expect(screen.queryByTestId(/client_name-all-btn/i)).toBeTruthy()

        // leaving the tile hides them again while collapsed
        fireEvent.mouseOut(card, { relatedTarget: document.body })
        expect(screen.queryByTestId(/client_name-all-btn/i)).toBeFalsy()

        // clicking the label expands the filter; tools stay visible while expanded
        fireEvent.click(screen.queryByTestId(/hr-filter-label-client_name/i))
        fireEvent.mouseOut(card, { relatedTarget: document.body })
        expect(screen.queryByTestId(/client_name-all-btn/i)).toBeTruthy()
    });
});
