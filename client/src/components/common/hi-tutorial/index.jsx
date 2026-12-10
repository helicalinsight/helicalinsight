import { useSelector, useDispatch } from "react-redux";
import React from "react";
import { useTranslation } from "react-i18next";
import { Popconfirm } from "antd";
import { CloseOutlined } from "@ant-design/icons";
import { appActions } from "../../../redux/actions/app.actions";
import tutorialItems from "./tutorial-items";
import { Typography, Row, Col } from "antd";
import { getRtlPlacement } from "../../../i18n/direction";
import "./index.scss";

const { Title, Paragraph } = Typography;

const TutorialInfo = (props) => {
  const { t, i18n } = useTranslation();
  const { elementKey, placement = "bottom", showFbCompact, className = '' } = props;
  const tutorialData = useSelector((state) => state.app.tutorialData || {});
  const showFileBrowser = useSelector((state) => state.fileBrowser.showFileBrowser);
  const activeRoute = useSelector((state) => state.app.activeRoute);
  const { key, description, descriptionKey, descriptionSections, title, titleKey, moduleKey } = tutorialData;
  const tutorialIndex = tutorialItems[moduleKey]?.findIndex(
    (item) => item.key === key
  );
  const resolvedTitle = titleKey ? t(titleKey) : title;
  const resolvedDescription = descriptionKey
    ? t(descriptionKey)
    : descriptionSections
      ? (
        <div>
          {descriptionSections.map((section, idx) => (
            <React.Fragment key={section.headingKey}>
              {idx > 0 && <br />}
              <h5>{t(section.headingKey)}</h5>
              <p>{t(section.bodyKey)}</p>
            </React.Fragment>
          ))}
        </div>
      )
      : description;
  const text = (
    <Row className="hi-tutorial-container">
      <Col span={24}>
        <Row justify="space-between">
          <Col span={20}>
            <Title
              data-testid="hi-tutorial-title"
              className="hi-title"
              level={5}
            >
              {resolvedTitle}
            </Title>
          </Col>
          <Col>
            <CloseOutlined
              onClick={() => {
                dispatch(
                  appActions.changeTutorialData({
                    key,
                    moduleKey,
                    status: "exit",
                  })
                );
              }}
            />
          </Col>
        </Row>
      </Col>
      <Col>
        <Paragraph className="hi-description">{resolvedDescription}</Paragraph>
      </Col>
    </Row>
  );
  const dispatch = useDispatch();
  const confirm = (e) => {
    dispatch(appActions.changeTutorialData({ key, moduleKey, status: "next" }));
    if (activeRoute.includes("metadata")) {
      e.stopPropagation();
    }
  };

  const cancel = (e) => {
    if (
      !tutorialIndex ||
      tutorialIndex === tutorialItems[moduleKey]?.length - 1
    ) {
      dispatch(
        appActions.changeTutorialData({ key, moduleKey, status: "exit" })
      );
    }
    dispatch(appActions.changeTutorialData({ key, moduleKey, status: "back" }));
    if (activeRoute.includes("metadata")) {
      e.stopPropagation();
    }
  };
  if (elementKey !== key) {
    return (
      <div data-testid="hi-tutorial" className="hi-tutorial-info">
        {props.children}
      </div>
    );
  }
  return (
    <div
      onClick={(e) => {
        if (
          !activeRoute.includes("metadata")
          // &&
          // !activeRoute.includes("designer")
        ) {
          e.stopPropagation();
        }
      }}
      data-testid="hi-tutorial"
      className="hi-tutorial-info"
    >
      <Popconfirm
        icon={false}
        title={text}
        overlayClassName={`hi-tutorial ${className}`}
        placement={getRtlPlacement(placement, i18n.language)}
        visible={(key === elementKey) && (elementKey === "hi-designer-reports") ? showFbCompact ? true : !showFileBrowser : !showFileBrowser}
        onConfirm={confirm}
        onCancel={cancel}
        okText={
          tutorialItems[moduleKey]?.length === 1
            ? t("settings:TUTORIAL_EXIT")
            : tutorialIndex === tutorialItems[moduleKey]?.length - 1
              ? t("settings:TUTORIAL_EXIT")
              : t("common:NEXT")
        }
        showCancel={tutorialItems[moduleKey]?.length > 1}
        cancelText={
          tutorialItems[moduleKey]?.length === 1
            ? null
            : !tutorialIndex
              ? t("settings:TUTORIAL_EXIT")
              : t("common:BACK")
        }
      >
        {props.children}
      </Popconfirm>
    </div>
  );
};

export default TutorialInfo;
