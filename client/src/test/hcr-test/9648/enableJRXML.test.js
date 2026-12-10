import { handleSaveHcr } from "../../../components/hi-canned-reports/hcrHelperMethods";

test.each([
    [true, true],
    [false, false],
    [undefined, false],
])("saves JRXML setting %s as %s", (enableJRXML, expected) => {
    const saveHcrRequest = jest.fn();
    handleSaveHcr({
        dispatch: jest.fn(),
        saveHcrRequest,
        flowchartInstance: {},
        dsPaneTypes: [],
        hcrDiagramNodesData: [],
        previewFormData: { generateXML: !expected },
        enableJRXML,
    });

    const payload = saveHcrRequest.mock.calls[0][0];
    expect(payload.state.enableJRXML).toBe(expected);
    expect(payload.previewFormData.generateXML).toBe(expected);
});
