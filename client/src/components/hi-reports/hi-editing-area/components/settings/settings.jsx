
import { Button, Card, Checkbox, InputNumber, Radio, Row, Space, Table, Tooltip } from 'antd';
import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { fileBrowserActions } from '../../../../../redux/actions';
import { changeOptions } from "../../../../../redux/actions/hreport.actions";
import HITooltip from "../../../../common/components/hi-tooltip";
import ShortCutText from '../../../../common/hi-shortcuts/hi-shortcuts';
import { isMatchingShortcut, resetShortcuts } from '../../../utils/utilities';
import { reportHasRawSql } from '../../../utils/base';
import { InfoCircleFilled, InfoCircleOutlined, InfoOutlined } from '@ant-design/icons';

const Settings = ({ openFileBrowser }) => {
    const { t } = useTranslation();
    const dispatch = useDispatch()
    const changeMdRef = useRef()
    const keysPressed = useSelector(store => store.app.keysPressed)
    const currentSCLocation = useSelector(store => store.app.currentSCLocation)
    useEffect(() => {
        if (currentSCLocation === 'HR ST') {
            if (isMatchingShortcut(keysPressed, ['t', 'c'])) {
                if (changeMdRef.current) {
                    changeMdRef.current.click()
                    resetShortcuts(dispatch)
                }
            }
        }
    }, [keysPressed])
    const { options, metadata, ...restReport } = useSelector(state => {
        let activeReport = state.hreport.present.reports.find(report => report.active)
        return activeReport
    })
    const isRAWFunctionUsed = reportHasRawSql(restReport);
    const { limitBy, sample, prependTableNameToAlias } = options
    const toggleSample = e => {
        if (sample === e) return null
        // dispatch(changeOptions({ sample: e, limitBy, prependTableNameToAlias }))
        dispatch(changeOptions({ sample: e, limitBy: e === 'full' ? 1000 : limitBy, prependTableNameToAlias })) /// fix for 6693
    }
    const onChange = e => {
        dispatch(changeOptions({ sample, limitBy: e, prependTableNameToAlias }))
    }
    const toggleAlias = (e) => {
        dispatch(changeOptions({ sample, limitBy, prependTableNameToAlias: e.target.checked }))
    }
    let { metadataDir, metadataName } = metadata || { metadataDir: t("reportTranslation:PLEASE_SELECT_METADATA"), metadataName: t("reportTranslation:PLEASE_SELECT_METADATA") }
    let columns = [
        {
            title: 'key',
            dataIndex: 'key',
            key: 'key',
            ellipsis: {
                showTitle: false,
            },
            render: (text) => (
                <HITooltip title={text}>
                    {text}
                </HITooltip>
            ),
        },
        {
            title: 'value',
            dataIndex: 'value',
            key: 'value',
            ellipsis: {
                showTitle: false,
            },
            render: (text) => (
                <HITooltip title={text}>
                    :{text}
                </HITooltip>
            ),
        }
    ]
    let dataSource = [
        { key: t("reportTranslation:LOCATION"), value: metadataDir },
        { key: t("common:NAME"), value: metadataName },
    ]
    return (
        <div>
            <Card data-testid="hi-report-settings" size="small" title={t("reportTranslation:SAMPLE_SIZE")}  >
                <Row className="sample-row" >

                    <Radio checked={sample === "sample"} onChange={() => toggleSample("sample")} >{t("reportTranslation:SAMPLE")}</Radio>
                </Row>
                {sample === "sample" && <Row className="sample-row" >
                    <InputNumber data-testid="hr-sample-iput" min={0} value={limitBy} onChange={onChange} />
                </Row>}
                <Row className="sample-row" >
                    <Space>
                        <Radio checked={sample === "full"} onChange={() => toggleSample("full")}><Tooltip title={t("reportTranslation:FULL_SAMPLE_WARNING")}>{t("reportTranslation:FULL")}</Tooltip></Radio>
                    </Space>
                </Row>
                <Row className="sample-row" >
                    <Space>
                        <Checkbox onChange={toggleAlias} checked={prependTableNameToAlias} >
                            {t("reportTranslation:PREPEND_TABLE_NAMES")}
                        </Checkbox>
                    </Space>
                </Row>
            </Card>
            <Card size="small" title={t("reportTranslation:CURRENT_METADATA_FILE")} className="change-metadata" >
                <Row>
                    <Table className={"hr-selected-md-info"} dataSource={dataSource} columns={columns} pagination={false} showHeader={false} />
                    <ShortCutText text="C" scLocation="HR ST">
                        <Button
                            type="primary"
                            ref={changeMdRef}
                            onClick={() => {
                                dispatch(fileBrowserActions.setShowFileBrowser(true))
                                openFileBrowser("metadata", true)
                            }}
                            icon={
                                isRAWFunctionUsed ? <Tooltip title={t("reportTranslation:NATIVE_QUERIES_METADATA_WARNING")}>
                                    <InfoCircleOutlined />
                                </Tooltip> : null
                            }
                        >
                            {t("reportTranslation:CHANGE_METADATA")}
                        </Button>
                    </ShortCutText>
                </Row>
            </Card>
        </div>
    )
}

export default Settings