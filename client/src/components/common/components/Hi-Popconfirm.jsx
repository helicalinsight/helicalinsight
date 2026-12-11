import { useTranslation } from "react-i18next";

const PopconfirmBody = ({ intent, description = undefined, width }) => {
  const { t } = useTranslation();
  const data = {
    delete: {
      title: t("common:DELETE"),
      description: t("common:CONFIRM_DELETE"),
    },
  };

  return (
    <div
      style={{
        maxWidth: "550px",
        marginBottom: '5px',
        width: width || "350px",
        wordWrap: "break-word"
      }}
    >
      <div>
        <h3 ><b>{data[intent]?.title}</b></h3>
      </div>
      <p style={{ Font: "bold" }}>{description ?? data[intent]?.description}</p>
    </div>
  );
};

export default PopconfirmBody;
