import { Drawer } from "antd";
import { useTranslation } from "react-i18next";
import { HIOwnershipTransfer } from "./hi-ownership";
import { getRtlPlacement } from "../../../../i18n/direction";

export default function RecycleBinOwnershipDrawer({ onCloseDrawer, visible, recyclebinItem, ownershipSearchedColumn, setOwnershipSearchedColumn, searchOwnershipText, setSearchOwnershipText }) {
    const { t } = useTranslation();
    return <Drawer
        title={t("admin:OWNERSHIP_TRANSFER")}
        placement={getRtlPlacement("right")}
        size="large"
        onClose={onCloseDrawer}
        visible={visible}
        className="ownership-drawer"
    >
        <HIOwnershipTransfer recyclebinItem={recyclebinItem} ownershipSearchedColumn={ownershipSearchedColumn} setOwnershipSearchedColumn={setOwnershipSearchedColumn} searchOwnershipText={searchOwnershipText} setSearchOwnershipText={setSearchOwnershipText} visible={visible} />
    </Drawer>;
}