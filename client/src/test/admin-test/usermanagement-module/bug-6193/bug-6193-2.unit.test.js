import "regenerator-runtime/runtime";
import "../../../../utils/polyfill/url";
import { configureStore } from "@reduxjs/toolkit";
import { act, fireEvent, render, screen,  } from "@testing-library/react";
import { Provider } from "react-redux";
import axios from "axios";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { storeData } from "./bug-6193-2-mock-data";
import { ConfigProvider } from "antd";
import '@testing-library/jest-dom';

// Mock muze wasm fetch which otherwise rejects with "Network request failed" mid-suite.
const __originalFetch = global.fetch;
global.fetch = jest.fn((url, ...rest) => {
  const urlStr = String(url);
  if (urlStr.includes(".wasm") || urlStr.includes("muze")) {
    return new Promise(() => {});
  }
  return __originalFetch ? __originalFetch(url, ...rest) : Promise.reject(new Error("fetch not available"));
});
afterAll(() => {
  global.fetch = __originalFetch;
});

// eslint-disable-next-line @typescript-eslint/no-var-requires
const reducers = require("../../../../redux").default;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { HIAddRoleFormWithDrawer } = require("../../../../components/hi-admin/components/hi-userManagement/components");

const crypto = require("crypto");

const App = ({ intial_designer_state }) => {
  const store = configureStore({
    reducer: reducers,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: {
          extraArgument: axios,
        },
        immutableCheck: false,
        serializableCheck: false,
      }),
     preloadedState:{admin:storeData}, 
  });
  return (
    <DndProvider backend={HTML5Backend}>
      <Provider store={store}>
        <ConfigProvider>
        <HIAddRoleFormWithDrawer />
        </ConfigProvider>
      </Provider>
    </DndProvider>
  );
};

describe("User Management Add Role Form Drawer Test", () => {
  it('should display an error message when input is less than 3 characters', async () => {
    const { getByLabelText,getByText} = render(<App />,);

    const input = getByLabelText('Name');
    act(()=>{
        fireEvent.change(input, { target: { value: '*' } });
    })
    
    fireEvent.keyDown(document, { key: "Enter", code: "Enter" });
    fireEvent.keyUp(document, { key: "Enter", code: "Enter" });
    const errorMsg = "Role name must be at least three characters";
    const validationMessage = await screen.findByText(errorMsg);
    expect(validationMessage).toHaveTextContent(errorMsg);
  });

//   it('should display an error message when input is empty', async () => {
//     const { getByLabelText} = render(<App />,);

//     const input = getByLabelText('Name');
//     act(()=>{
//         fireEvent.change(input, { target: { value: '' } });
//     })
    
//     fireEvent.keyDown(document, { key: "Enter", code: "Enter" });
//     fireEvent.keyUp(document, { key: "Enter", code: "Enter" });
//     const errorMsg="Role name must be at least three characters"
//     const validationMessage = await screen.findByText(errorMsg);
//     expect(validationMessage).toHaveTextContent(errorMsg);
//   });

  it('should not display an error message when input is not empty', async () => {
    const { getByLabelText, queryByText } = render(<App />,);

    const input = getByLabelText('Name');
    act(()=>{
        fireEvent.change(input, { target: { value: 'John Doe' } });
        fireEvent.blur(input);
    
    })

    const errorMessage = queryByText("Role name must be at least three characters");
    expect(errorMessage).toBe(null)
  });


  it('should not display an error message when input is greater than 60', async () => {
    const { getByLabelText, queryByText } = render(<App />,);

    const input = getByLabelText('Name');
    act(()=>{
        fireEvent.change(input, { target: { value: 'John Doe'.repeat(60) } });
        fireEvent.blur(input);
    
    })

    const errorMessage = queryByText("Role name not more than 60 characters");
    expect(errorMessage).toBe(null)
  });


  it('should not display an error message when input is other special characters', async () => {
    const { getByLabelText, queryByText } = render(<App />,);

    const input = getByLabelText('Name');
    act(()=>{
        fireEvent.change(input, { target: { value: 'John Do*' } });
        fireEvent.blur(input);
    
    })

    const errorMessage = queryByText("Role name can only use A-Z, a-z, 0-9, ., —, –, $, _, @, ,, &, -, /, !, +, and can have spaces");
    expect(errorMessage).toBe(null)
  });
});