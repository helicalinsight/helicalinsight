import { QuestionCircleOutlined } from "@ant-design/icons";
import { Drawer, Tooltip } from "antd";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { Typography, Collapse } from "antd";
import { getRtlPlacement } from "../../../i18n/direction";

const { Title, Paragraph, Text } = Typography;

const TabData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:TAB_PROPERTIES")}</Title>

      <Paragraph>
        <Text strong>{t("dashboard:JS_EDITOR_USE_BELOW_PROPERTIES")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`properties.tab.enable = true;
properties.tab.numberOfTabs = 2;
properties.tab.tabNames = "Tab 1, Tab 2";
properties.tab.tabType = "card";
properties.tab.activeTab = "Tab 1";
properties.tab.centered = true;`}
</pre>
      </Collapse>
    </div>
  );
};

const TextData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:TEXT_PROPERTIES")}</Title>

      <Paragraph>
        <Text strong>{t("dashboard:JS_EDITOR_USE_BELOW_PROPERTIES")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`properties.text.enable =true;
properties.text.link = "";
properties.text.text = "";
properties.text.text="<strong>hello</strong>"  //bold text
properties.text.text = "<em>hello</em>"  //emphasized text
properties.text.text = "<u>hello</u>"  //underline text
properties.text.text = "<s>hello</s>" //text with a strikethrough or a line through it .
properties.text.text = "<sub>hello</sub>" //subscript text
properties.text.text = "<sup>hello</sup>" //superscript text
properties.text.text = "<h1>hello</h1>"  //heading 1 (largest size)
properties.text.text = "<h2>hello</h2>"  //heading 2
properties.text.text = "<h3>hello</h3>"  //heading 3
properties.text.text = "<h4>hello</h4>"  //heading 4
properties.text.text = "<h5>hello</h5>"  //heading 5
properties.text.text = "<h6>hello</h6>"  //heading 6  (smallest size)
properties.text.text = "<p>hello</p>"  // normal heading size`}
</pre>
      </Collapse>
    </div>
  );
};

const ImageData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:IMAGE_PROPERTIES")}</Title>

      <Paragraph>
        <Text strong>{t("dashboard:JS_EDITOR_USE_BELOW_PROPERTIES")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`properties.image.enable =true;
properties.image.imageRepeat = "initial";
properties.image.imageSize = "fill";
properties.image.opacity = 30;
properties.image.url="<Image URL>";`}
</pre>
      </Collapse>
    </div>
  );
};

const DropdownData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:ACCESS_REPORT_WITH_DROPDOWN")}</Title>

      <Paragraph>
        <Text strong> {t("dashboard:TO_ACCESS_REPORT_WITH_JS_EDITOR")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`if(value === "A") {
open_report("7229/7229_1.hr");
}

if(value === "B") {
open_report("1149_Views/000_Save_time_000/Report_Chart.hr");
} 
`}
</pre>
      </Collapse>

      <Paragraph>
        <Text>
          {t("dashboard:DROPDOWN_HELP_1")}
        </Text>
      </Paragraph>
      <Paragraph>
        <Text>{t("dashboard:DROPDOWN_HELP_2")}</Text>
      </Paragraph>

      <Paragraph>
        <Text strong> {t("dashboard:DROPDOWN_HELP_TAB_HEADING")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`//compId is the the tabId
//tabIdx is the index of the tab (if it is not present by default the report will be added in the first tab)

let opts = {compId: "item-G1qUA",tabIdx: 0};

if(value === "A") {
open_report("7229/7229_1.hr", opts);
}

if(value === "B") {
open_report("1149_Views/000_Save_time_000/Report_Chart.hr");
}
`}
        </pre>
      </Collapse>

      <Paragraph>
        <Text>
          {t("dashboard:DROPDOWN_HELP_TAB_1")}
        </Text>
      </Paragraph>

      <Paragraph>
        <Text>
          {t("dashboard:DROPDOWN_HELP_TAB_2")}
        </Text>
      </Paragraph>

      <Paragraph>
        <Text>
          {t("dashboard:DROPDOWN_HELP_TAB_3")}
        </Text>
      </Paragraph>

      <Paragraph>
        <Text strong> {t("dashboard:DROPDOWN_HELP_MULTI_TAB_HEADING")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`//compId is the the tabId
//tabIdx is the index of the tab (if it is not present by default the report will be added in the first tab)

let optionOne = {compId: "item-VOJqQ",tabIdx: 0};

if(value === "A") {
open_report("7229/7229_1.hr", optionOne);
}

let optionTwo = {compId: "item-VOJqQ",tabIdx: 1};

if(value === "B") {
open_report("1149_Views/000_Save_time_000/Report_Chart.hr",optionTwo);
}

let optionThree = {compId: "item-VOJqQ",tabIdx: 2};

if(value === "C") {
open_report("1149_Views/000_Save_time_000/Report_Chart.hr",optionThree);
}
`}
        </pre>
      </Collapse>

      <Paragraph>
        <Text>
          {t("dashboard:DROPDOWN_HELP_MULTI_TAB_1")}
        </Text>
      </Paragraph>
      
      <Paragraph>
        <Text>
          {t("dashboard:DROPDOWN_HELP_MULTI_TAB_2")}
        </Text>
      </Paragraph>
      
      <Paragraph>
        <Text strong> {t("dashboard:DROPDOWN_HELP_CUSTOM_POS_HEADING")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`const opts = {layout: {x: 2, y:3, h:4, w:5}}

if(value === "A") {
open_report("7229/7229_1.hr", opts);
}

if(value === "B") {
open_report("1149_Views/000_Save_time_000/Report_Chart.hr");
} 

`}
        </pre>
      </Collapse>

      <Paragraph>
        <Text>
          <Paragraph><Text strong>• x </Text> {t("dashboard:DROPDOWN_HELP_X")}</Paragraph>
          <Paragraph><Text strong>• y </Text> {t("dashboard:DROPDOWN_HELP_Y")}</Paragraph>
          <Paragraph><Text strong>• h </Text> {t("dashboard:DROPDOWN_HELP_H")}</Paragraph>
          <Paragraph><Text strong>• w </Text> {t("dashboard:DROPDOWN_HELP_W")}</Paragraph>
        </Text>
      </Paragraph>

      



            
      <Paragraph>
        <Text strong> {t("dashboard:DROPDOWN_HELP_CUSTOM_POS_TAB_HEADING")}</Text>
      </Paragraph>

      <Collapse>
<pre>
{`const opts = {compId: "item-1MS0G" , layout: {x: 2, y:3, h:4, w:1}}

if(value === "A") {
open_report("7229/7229_1.hr", opts);
}

if(value === "B") {
open_report("1149_Views/000_Save_time_000/Report_Chart.hr");
} 
`}
        </pre>
      </Collapse>

      <Paragraph>
        <Text strong>• compId </Text> {t("dashboard:DROPDOWN_HELP_COMP_ID")}
      </Paragraph>

      <Paragraph>
        <Text>{t("dashboard:DROPDOWN_HELP_DEFAULT_POS")}</Text>
      </Paragraph>
      
    </div>
  );
};

const DashboardTabData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:TAB_PROPERTIES")}</Title>

      <Paragraph>
        <Text>
          {" "}
          {t("dashboard:JS_EDITOR_DASHBOARD_PROPERTIES_PREFIX")} <Text strong>{t("dashboard:PROPERTIES").toLowerCase()}</Text> {t("dashboard:JS_EDITOR_DASHBOARD_PROPERTIES_SUFFIX")}
        </Text>
      </Paragraph>

      <Collapse>
<pre>
{`//item-G1qUA is the tabId

properties.tab["item-G1qUA"].enable =true;
properties.tab["<tab-id>"].numberOfTabs = 2;
properties.tab["<tab-id>"].tabNames = "Tab 1, Tab 2";
properties.tab["<tab-id>"].tabType = "card";
properties.tab["<tab-id>"].activeTab="Tab 1";
properties.tab["<tab-id>"].centered = true;`}
</pre>
      </Collapse>

      <Paragraph>
        <Text>
          • {t("dashboard:FIND_TAB_ID_HINT")}
        </Text>
      </Paragraph>
    </div>
  );
};

const DashboardTextData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:TEXT_PROPERTIES")}</Title>

      <Paragraph>
        <Text>
          {" "}
          {t("dashboard:JS_EDITOR_DASHBOARD_PROPERTIES_PREFIX")} <Text strong>{t("dashboard:PROPERTIES").toLowerCase()}</Text> {t("dashboard:JS_EDITOR_DASHBOARD_PROPERTIES_SUFFIX")}
        </Text>
      </Paragraph>

      <Collapse>
<pre>
{`//item-zKDjL is the textId

properties.text["item-zKDjL"].enable =true;
properties.text["<text-id>"].link = "";
properties.text["<text-id>"].text = "";
properties.text["<text-id>"].text="<strong>hello</strong>"  //bold text
properties.text["<text-id>"].text = "<em>hello</em>"  //emphasized text
properties.text["<text-id>"].text = "<u>hello</u>"  //underline text
properties.text["<text-id>"].text = "<s>hello</s>" //text with a strikethrough or a line through it .
properties.text["<text-id>"].text = "<sub>hello</sub>" //subscript text
properties.text["<text-id>"].text = "<sup>hello</sup>" //superscript text
properties.text["<text-id>"].text = "<h1>hello</h1>"  //heading 1 (largest size)
properties.text["<text-id>"].text = "<h2>hello</h2>"  //heading 2
properties.text["<text-id>"].text = "<h3>hello</h3>"  //heading 3
properties.text["<text-id>"].text = "<h4>hello</h4>"  //heading 4
properties.text["<text-id>"].text = "<h5>hello</h5>"  //heading 5
properties.text["<text-id>"].text = "<h6>hello</h6>"  //heading 6  (smallest size)
properties.text["<text-id>"].text = "<p>hello</p>"  // normal heading size`}
</pre>
      </Collapse>

      <Paragraph>
        <Text>
          • {t("dashboard:FIND_TEXT_ID_HINT")}
        </Text>
      </Paragraph>
    </div>
  );
};

const DashboardImageData = ({ t }) => {
  return (
    <div style={{ padding: "20px" }}>
      <Title level={3}>{t("dashboard:IMAGE_PROPERTIES")}</Title>

      <Paragraph>
        <Text>
          {" "}
          {t("dashboard:JS_EDITOR_DASHBOARD_PROPERTIES_PREFIX")} <Text strong>{t("dashboard:PROPERTIES").toLowerCase()}</Text> {t("dashboard:JS_EDITOR_DASHBOARD_PROPERTIES_SUFFIX")}
        </Text>
      </Paragraph>

      <Collapse>
<pre>
{`//item-Vf9qy is the imageId

properties.image["item-Vf9qy"].enable =true;
properties.image["<image-id>"].imageRepeat = "initial";
properties.image["<image-id>"].imageSize = "fill";
properties.image["<image-id>"].opacity = 30;
properties.image["<image-id>"].url="<Image URL>";`}
</pre>
      </Collapse>

      <Paragraph>
        <Text>
          • {t("dashboard:FIND_IMAGE_ID_HINT")}
        </Text>
      </Paragraph>
    </div>
  );
};

const JsDrawer = ({ compType, isDashboard }) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  const showDrawer = () => {
    setVisible(true);
  };
  const onClose = () => {
    setVisible(false);
  };

  let dashboardContent;

  if (isDashboard) {
    dashboardContent = (
      <div>
        <DashboardTabData t={t} />
        <DashboardTextData t={t} />
        <DashboardImageData t={t} />
      </div>
    );
  } else {
    dashboardContent = (
      <>
        {compType === "tab" && <TabData t={t} />}
        {compType === "text" && <TextData t={t} />}
        {compType === "image" && <ImageData t={t} />}
        {compType === "select-dropdown" && <DropdownData t={t} />}
      </>
    );
  }

  return (
    <>
      <Tooltip title={t("dashboard:JS_DRAWER_INFO_TOOLTIP")}>
        <QuestionCircleOutlined
          style={{ marginInlineStart: "5px", fontSize: "10px" }}
          onClick={showDrawer}
        />
      </Tooltip>

      <Drawer
        title={t("dashboard:JS_EDITOR")}
        placement={getRtlPlacement("right")}
        onClose={onClose}
        visible={visible}
        width={"60%"}
      >
        {dashboardContent}
      </Drawer>
    </>
  );
};

export default JsDrawer;
