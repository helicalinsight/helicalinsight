


import React from 'react';
import { Row } from 'antd';
import { useTranslation } from 'react-i18next';



export const DescriptionComponent = props => {
    const { t } = useTranslation();
    let { activeFunc, databaseFunctions } = props
    let datatypes = Object.keys(databaseFunctions)
    let funcList = []
    datatypes.map(type => {
        databaseFunctions[type].map(func => {
            funcList.push(func)
        })
    })
    let activeFuncVal;
    funcList.map(func => {
        if (func.value === activeFunc) {
            activeFuncVal = func
        }
    })
    if (activeFuncVal) {
        return (
            <Row data-testid = "hi-reports-description-row" className="description" >
                <div  >
                    <div><span className="side-heading" >{t("common:VALUE")}:</span> {activeFuncVal.value} </div>
                    <div><span className="side-heading" >{t("reportTranslation:SIGNATURE")}:</span> {activeFuncVal.signature} </div>
                    <div><span className="side-heading" >{t("common:DESCRIPTION")}:</span> {activeFuncVal.description} </div>
                </div>
            </Row>
        )
    } else {
        return null;
    }
}

export default DescriptionComponent;