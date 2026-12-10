import { Modal } from "antd";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { derivedFormDataConvertorToReportProps } from "../../utils/instant-bi-utilities";
import { handleEditModalOnOK } from "./hi-handle-edit-mode-on-ok";
import "./hi-instant-bi-report-toolbar.scss";

const HIInstantBIEditButtonModal = ({
  editModalVisible,
  setEditModalVisible,
}) => {
  const { t } = useTranslation();
  const derivedFormdata = useSelector(
    (state) => state.instantBI.derivedFormdata
  );
  const metadata = useSelector((state) => state.instantBI.metadata);
  const dispatch = useDispatch();
  let reportProps = derivedFormDataConvertorToReportProps({
    derivedFormData: derivedFormdata,
    metadata: metadata,
  });
  return (
    <Modal
      visible={editModalVisible}
      okText={t("instantBi:LEAVE")}
      onOk={() => {
        handleEditModalOnOK({ dispatch, reportProps });
      }}
      onCancel={() => {
        setEditModalVisible(false);
      }}
    >
      {t("instantBi:CONFIRM_LEAVE")}
    </Modal>
  );
};

export default HIInstantBIEditButtonModal;
