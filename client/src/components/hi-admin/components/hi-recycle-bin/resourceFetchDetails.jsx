import { Divider, Drawer, Table, Tooltip, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import admin from "../../../../base/requests/admin.request";
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { VList } from "virtuallist-antd";
import { handleFetchDetailsDataSource } from "./helperMethods";
import CustomSkeletonFilebrowser from "../../../common/custom-icons/CustomSkeletons/filebrowser/CustomSkeletonFilebrowser";
import { getRtlPlacement } from "../../../../i18n/direction";

const { Paragraph } = Typography;

const RecycleBinResourceDetails = ({ visible, onCloseDrawer, recyclebinItemRows = [] }) => {
    const { t } = useTranslation();
    const [resourceDetails, setResourceDetails] = useState([]);
    // const [resourcesData, setResourcesData] = useState([]);
    // const [usersData, setUsersData] = useState([]);
    // const [dataSourcesData, setDataSourcesData] = useState([]);
    const dispatch = useDispatch();
    const { postRecycleBinResourceDetailsRequest } = admin(dispatch);
    const [expandedKeys, setExpandedKeys] = useState([]);
    const [loading, setLoading] = useState(false);


    useEffect(() => {
        if (visible) {
            setResourceDetails([]);
            setLoading(true);
            if (recyclebinItemRows.length) {
                const formdata = { action: "fetchDetails", recycleBinIds: recyclebinItemRows.map(obj => obj.recycleBinId) }
                postRecycleBinResourceDetailsRequest(formdata, (res) => {
                    setExpandedKeys([]);
                    setResourceDetails(handleFetchDetailsDataSource({ recyclebinItemRows, res }))
                    setLoading(false);
                }, (err) => { 
                    setLoading(false);
                })
            }
        }
    }, [visible])

    const Columns = [
        {
            title: t("admin:RESOURCE_NAME"),
            dataIndex: 'resourceName',
            key: 'resourceName',
            render: (resourceName) => (
                <Tooltip
                    placement="topLeft"
                    overlayClassName="z-index-100000"
                    title={resourceName + ""}
                >
                    {resourceName}
                </Tooltip>
            ),
        }
    ];

    // const vComponents = useMemo(() => {
    //     return VList({
    //         height: 400,
    //         vid: "resource-details",
    //     });
    // }, []);

    const expandedRowRender = (record) => {
        const resourcesColumns = [
            {
                title: t("common:NAME"),
                id: "name",
                dataIndex: "name",
                // width: 100,
                render: (name) => (
                    <Tooltip
                        placement="topLeft"
                        title={name}
                        overlayClassName="z-index-100000"
                        overlayInnerStyle={{ height: "100%", fontSize: 14 }}
                    >
                        <Paragraph style={{ maxWidth: 100, marginBottom: 0 }} ellipsis={true}>
                            {name}
                        </Paragraph>
                    </Tooltip>
                ),
            },
            {
                title: t("admin:PATH"),
                id: "path",
                className: "table-ellipsis",
                dataIndex: "path",
                // width: 110,
                render: (path) => (
                    <Tooltip
                        placement="topLeft"
                        title={path}
                        overlayClassName="z-index-100000"
                        overlayInnerStyle={{ height: "100%", fontSize: 14 }}
                    >
                        <Paragraph style={{ maxWidth: 120, marginBottom: 0 }} ellipsis={true}>
                            {path}
                        </Paragraph>
                    </Tooltip >
                ),
            },
            {
                title: t("admin:DELETED"),
                id: "deleted",
                dataIndex: "deleted",
                // width: 70,
                render: (deleted) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={deleted + ""}
                    >
                        {deleted ? <CheckOutlined className="green-clr" /> : <CloseOutlined className="red-clr" />}
                    </Tooltip>
                ),
            },
            {
                title: t("common:TYPE"),
                id: "type",
                dataIndex: "type",
                // width: 90,
                render: (type) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={t("admin:RESOURCES")}
                    >
                        {t("admin:RESOURCES")}
                    </Tooltip>
                ),
            },
            {
                title: t("admin:RESOURCE_ID"),
                id: "resourceId",
                dataIndex: "resourceId",
                // width: 90,
                render: (resourceId) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={resourceId}
                    >
                        {resourceId}
                    </Tooltip>
                ),
            },
        ];
        const datasourcesColumns = [
            {
                title: t("common:NAME"),
                id: "name",
                dataIndex: "name",
                // width: 100,
                render: (name) => (
                    <Tooltip
                        placement="topLeft"
                        title={name}
                        overlayClassName="z-index-100000"
                        overlayInnerStyle={{ height: "100%", fontSize: 14 }}
                    >
                        <Paragraph style={{ maxWidth: 100, marginBottom: 0 }} ellipsis={true}>
                            {name}
                        </Paragraph>
                    </Tooltip>
                ),
            },
            {
                title: t("common:TYPE"),
                id: "type",
                dataIndex: "type",
                // width: 60,
                render: (type) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={type}
                    >
                        {type}
                    </Tooltip>
                ),
            },
            {
                title: t("admin:DELETED"),
                id: "deleted",
                dataIndex: "deleted",
                // width: 70,
                render: (deleted) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={deleted + ""}
                    >
                        {deleted ? <CheckOutlined className="green-clr" /> : <CloseOutlined className="red-clr" />}
                    </Tooltip>
                ),
            },
            {
                title: t("admin:CONNECTION_ID"),
                id: "connectionId",
                dataIndex: "connectionId",
                // width: 110,
                render: (connectionId) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={connectionId}
                    >
                        {connectionId}
                    </Tooltip>
                ),
            },
            {
                title: t("admin:DIRECTORY"),
                id: "directory",
                dataIndex: "directory",
                // width: 90,
                render: (directory) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={directory}
                    >
                        {directory || "NA"}
                    </Tooltip>
                ),
            },
        ];
        const usersColumns = [
            {
                title: t("common:NAME"),
                id: "name",
                dataIndex: "name",
                // width: 100,
                render: (name) => (
                    <Tooltip
                        placement="topLeft"
                        title={name}
                        overlayClassName="z-index-100000"
                        overlayInnerStyle={{ height: "100%", fontSize: 14 }}
                    >
                        <Paragraph style={{ maxWidth: 100, marginBottom: 0 }} ellipsis={true}>
                            {name}
                        </Paragraph>
                    </Tooltip>
                ),
            },
            {
                title: t("admin:ID"),
                id: "id",
                dataIndex: "id",
                // width: 50,
                render: (id) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={id}
                    >
                        {id}
                    </Tooltip>
                ),
            },
            {
                title: t("admin:DELETED"),
                id: "deleted",
                dataIndex: "deleted",
                // width: 70,
                render: (deleted) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={deleted + ""}
                    >
                        {deleted ? <CheckOutlined className="green-clr" /> : <CloseOutlined className="red-clr" />}
                    </Tooltip>
                ),
            },
            {
                title: t("common:TYPE"),
                id: "type",
                dataIndex: "type",
                // width: 90,
                render: (type) => (
                    <Tooltip
                        placement="topLeft"
                        overlayClassName="z-index-100000"
                        title={t("admin:USERS")}
                    >
                        {t("admin:USERS")}
                    </Tooltip>
                ),
            },
        ];

        const { usersData = [], resourcesData = [], dataSourcesData = [] } = record?.associatedDetails || {};

        return <>
            {(resourcesData.length > 0) && <>
                <Table columns={resourcesColumns} dataSource={resourcesData} pagination={false} />
                <Divider />
            </>}
            {(dataSourcesData.length > 0) && <>
                <Table columns={datasourcesColumns} dataSource={dataSourcesData} pagination={false} />
                <Divider />
            </>}
            {(usersData.length > 0) && <Table columns={usersColumns} dataSource={usersData} pagination={false} />}
        </>
    };

    return (
        <Drawer
            title={t("admin:ASSOCIATED_DETAILS")}
            placement={getRtlPlacement("right")}
            size="large"
            onClose={onCloseDrawer}
            visible={visible}
            className="resource-details-drawer"
        >
             {loading ? (
            <CustomSkeletonFilebrowser size="mini" />
        ) : (
            <Table
                columns={Columns}
                dataSource={resourceDetails}
                bordered
                size="small"
                pagination={{ simple: false, size: 'small' }}
                expandable={{
                    expandedRowRender,
                    defaultExpandedRowKeys: ['0'],
                    expandedRowKeys: expandedKeys,
                    onExpand: ((isExpand, record) => {
                        if (isExpand) {
                            if (!expandedKeys.includes(record.key)) {
                                setExpandedKeys(prevKeys => [...prevKeys, record.key])
                            }
                        } else {
                            setExpandedKeys(prevKeys => prevKeys.filter(key => key !== record.key))
                        }
                    })
                }}
                // scroll={{ y: 400 }}
                rowKey="recycleBinId"
                // components={vComponents}
                rowClassName={({ index }) => {
                    let className = index % 2 && "table-row-color";
                    return className;
                }}
            />
        )}
        </Drawer>
    );
};

export default RecycleBinResourceDetails;
