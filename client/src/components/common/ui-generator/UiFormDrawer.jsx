import { Button, Drawer } from "antd";
import { useTranslation } from "react-i18next";
import { labelWithInfo } from "./labelWithInfo";
import { UiFormGenerator } from "./UiFormGenerator";
import { getRtlPlacement } from "../../../i18n/direction";

/**
 * Right-side drawer that hosts a layout-driven form (backend JSON → UI).
 */
export const UiFormDrawer = ({
  visible,
  onClose,
  onSave,
  saving = false,
  title,
  description,
  width = 720,
  form,
  layout,
  isAdd = false,
  className = "my-drawer ui-form-drawer",
  children,
  destroyOnClose = true,
  okText,
  cancelText,
  showFooter = true,
}) => {
  const { t } = useTranslation();
  const resolvedOkText = okText ?? t("Modals:SAVE_TITLE");
  const resolvedCancelText = cancelText ?? t("Modals:CANCEL");
  const drawerTitle =
    title || layout?.title ? (
      <span className="hi-drawer-title">
        {labelWithInfo(title || layout?.title, description || layout?.description)}
      </span>
    ) : null;

  return (
    <Drawer
      title={drawerTitle}
      placement={getRtlPlacement("right")}
      width={layout?.width || width}
      className={className}
      visible={visible}
      onClose={onClose}
      destroyOnClose={destroyOnClose}
      footer={
        showFooter ? (
          <div style={{ textAlign: "end" }}>
            <Button onClick={onClose} style={{ marginInlineEnd: 8 }}>
              {resolvedCancelText}
            </Button>
            <Button type="primary" loading={saving} onClick={onSave}>
              {resolvedOkText}
            </Button>
          </div>
        ) : null
      }
    >
      {children || (
        <UiFormGenerator form={form} layout={layout} isAdd={isAdd} />
      )}
    </Drawer>
  );
};

export default UiFormDrawer;
