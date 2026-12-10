import { Drawer, Table } from "antd";
import { useTranslation } from "react-i18next";
import { getRtlPlacement } from "../../../../i18n/direction";

const MoreRecycleBinInfo = ({ visible, moreInfo = [], onCloseDrawer }) => {
    const { t } = useTranslation();
    const moreInfoColumns = [
        {
            title: t("common:KEY"),
            id: "recycleBinKey",
            dataIndex: "recycleBinKey",
        },
        {
            title: t("common:VALUE"),
            id: "recycleBinValue",
            dataIndex: "recycleBinValue",
            render: (text, record) => {
                const { recycleBinKey, recycleBinValue } = record;
                return <span>{recycleBinValue.toString()}</span>;
            },
        },
    ];

    const dataInfo = moreInfo?.find(ele => ele.recycleBinKey === 'Data');
    const nameInfo = dataInfo?.children.find(ele => ele.recycleBinKey === 'Name');
    const title = t("admin:ITEM_DETAILS", { name: nameInfo?.recycleBinValue });

    return (
        <Drawer
            destroyOnClose={true}
            title={title}
            placement={getRtlPlacement("right")}
            size="large"
            onClose={onCloseDrawer}
            visible={visible}
            className="more-info-drawer"
        >
            <Table
                columns={moreInfoColumns}
                dataSource={moreInfo}
                bordered
                size="small"
                pagination={false}
                expandable={{
                    defaultExpandAllRows: true,
                }}
                rowClassName={({ index }) => {
                    let className = index % 2 && "table-row-color";
                    return className;
                }}
            />
        </Drawer>
    );
};

export default MoreRecycleBinInfo;
