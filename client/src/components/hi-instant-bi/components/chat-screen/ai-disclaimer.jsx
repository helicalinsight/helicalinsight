import { useTranslation } from "react-i18next";
import "./ai-disclaimer.scss";

const AI_DISCLAIMER_TEXT = "Slash uses AI and may generate inaccurate insights. Verify key findings.";

const AiDisclaimer = ({ className = "", slashMode = false }) => {
  const { t } = useTranslation();
  return (
    <p
      data-testid="ib-ai-disclaimer"
      className={`ib-ai-disclaimer ${className}`.trim()}
    >
      {slashMode ? AI_DISCLAIMER_TEXT : t("instantBi:AI_DISCLAIMER")}
    </p>
  );
};

export default AiDisclaimer;
