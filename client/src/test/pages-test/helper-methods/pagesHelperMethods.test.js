import {
    getHreportSaveInputName,
    shouldUpdateHreportDocumentTitle,
    validateReportName,
    validateDesignerName,
} from "../../../pages/utils/helperMethods";

describe('shouldUpdateHreportDocumentTitle', () => {
    test.each([
        'open',
        'dashboard',
        'filter',
        'instant-bi',
        'instant-bi-create',
        'instant-bi-open',
        'dashboard-create',
        'dashboard-instant-filter',
        'instant.dashboard.filter',
    ])('should not update the document title in %s mode', (mode) => {
        expect(shouldUpdateHreportDocumentTitle(mode)).toBe(false);
    });

    test.each([undefined, 'create', 'edit'])('should update the document title in %s mode', (mode) => {
        expect(shouldUpdateHreportDocumentTitle(mode)).toBe(true);
    });
});

describe('validateReportName', () => {
    test('should return error if name is less than 3 characters', () => {
        expect(validateReportName('ab')).toBe('Report name should be atleast 3 characters long');
    });

    test('should return error if name exceeds 60 characters', () => {
        expect(validateReportName('a'.repeat(61))).toBe('Report name should not exceed 60 characters');
    });

    test('should return false if name is valid with 3 characters', () => {
        expect(validateReportName('abc')).toBe(false);
    });

    test('should return false if name is valid with 60 characters', () => {
        expect(validateReportName('a'.repeat(60))).toBe(false);
    });

    test('should return false if name contains valid characters and length is within limit', () => {
        expect(validateReportName('Valid-Name_1.2')).toBe(false);
    });
});

describe('getHreportSaveInputName', () => {
    test('uses the copied report-spec name before the report has been saved', () => {
        expect(
            getHreportSaveInputName({
                reportName: 'Copied report',
            })
        ).toBe('Copied report');
    });

    test.each([
        'Untitled',
        'Untitled 1',
        'Untitled1',
        'Untitled 2',
        'Untitled_12',
        'untitled_1',
        undefined,
    ])(
        'preserves the default name for a new report named %s',
        (reportName) => {
            expect(getHreportSaveInputName({ reportName })).toBe('Report_1');
        }
    );

    test('uses the existing saved report name', () => {
        expect(
            getHreportSaveInputName({
                location: '/reports',
                uuid: 'report-id',
                reportName: 'Saved report',
            })
        ).toBe('Saved report');
    });
});

describe('validateDesignerName', () => {
    test('should return error if name is less than 3 characters', () => {
        expect(validateDesignerName('ab')).toBe('Designer name should be atleast 3 characters long');
    });

    test('should return error if name exceeds 60 characters', () => {
        expect(validateDesignerName('a'.repeat(61))).toBe('Designer name should not exceed 60 characters');
    });

    test('should return false if name is valid with 3 characters', () => {
        expect(validateDesignerName('abc')).toBe(false);
    });

    test('should return false if name is valid with 60 characters', () => {
        expect(validateDesignerName('a'.repeat(60))).toBe(false);
    });

    test('should return false if name contains valid characters and length is within limit', () => {
        expect(validateDesignerName('Valid-Name_1.2')).toBe(false);
    });
});