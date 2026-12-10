import { Row, Col, Form, Tooltip, Input, Space, Button } from "antd";
import { useTranslation } from "react-i18next";
import { fileBrowserActions } from "../../../redux/actions";
import { HIFileBrowser } from "../..";
import { useSelector, useDispatch } from "react-redux";
import {
  FolderOpenOutlined,
  EditOutlined,
  QuestionCircleOutlined,
} from "@ant-design/icons";
import {
  setButtonType,
  setFileBrowserFolder,
} from "../../../redux/actions/datasource.actions";
import { useEffect, useRef } from "react";
import { UnControlled as CodeMirror } from "react-codemirror2";
import { getSampleCode } from "../utils/getSampleCode";
import { v4 as uuidv4 } from "uuid";
require("codemirror/mode/groovy/groovy");

const DataSourceAdvancedFiles = (props) => {
  const { t } = useTranslation();
  const {
    editable,
    activeKey,
    testConnClick,
    saveConnClick,
    editorInput = null,
    setEditorInput = false,
    checkIfGroovyPlain = () => { },
    checkIfGroovyManaged = () => { },
  } = props;
  const dispatch = useDispatch();
  const clickedActiveDatabaseData = useSelector(
    (store) => store.datasource.clickedActiveDatabaseData
  );
  const selectedDriverInfo = useSelector(
    (store) => store.datasource.selectedDriverInfo
  );
  const fileBrowserFolder = useSelector(
    (store) => store.datasource.fileBrowserFolder
  );
  // const clickedRecordData = useSelector(
  //   (store) => store.datasource.clickedRecordData
  // );
  const editData = useSelector(
    (store) => store.datasource.editData
  );
  const editorRef = useRef(null);

  useEffect(() => {
    // bug 5722 fix - start
    if (editable && editData?.data?.dir) {
      dispatch(
        setFileBrowserFolder({
          path: editData.data.dir,
        })
      );
    } else {
      dispatch(setFileBrowserFolder({}));
    }
    // bug 5722 fix - end
    typeof editorRef?.current?.editor?.setValue === "function" &&
      editorRef.current.editor.setValue(((activeKey === '1' && !editable) ? createdefaultCode() : editorInput) || "");
  }, [editable, activeKey]);


  useEffect(() => {
    if (editorInput === null) {
      let result = getSampleCode(
        clickedActiveDatabaseData,
        checkIfGroovyManaged
      );
      typeof editorRef?.current?.editor?.setValue === "function" &&
        editorRef.current.editor.setValue(result || "");
    }
  }, [editorInput]);

  const createdefaultCode = () => {
    let result = getSampleCode(
      clickedActiveDatabaseData,
      checkIfGroovyManaged
    );
    setEditorInput(result);
    typeof editorRef?.current?.editor?.setValue === "function" &&
      editorRef.current.editor.setValue(result || "");
    return result;
  }

  const getDefaultInput = () => {
    if (editorInput === null) { //  || (activeKey === '1' && !editable)
      return createdefaultCode();
    }
    return editorInput;
  };

  const renderEditorForGroovy = () => {
    return (
      <Form.Item label={[t("datasource:GROOVY")]}>
        <CodeMirror
          ref={editorRef}
          options={{
            lineWrapping: true,
            lint: true,
            mode: "groovy",
            lineNumbers: true,
            theme: "dracula",
            autoCloseTags: true,
            autoCloseBrackets: true,
          }}
          defaultValue={getDefaultInput()}
          onChange={(editor, data, value) => {
            setEditorInput(value);
          }}
        />
      </Form.Item>
    );
  };

  const isGroovy =
    checkIfGroovyManaged(clickedActiveDatabaseData) ||
    checkIfGroovyPlain(clickedActiveDatabaseData);

  return (
    <>
      <Row gutter={16}>
        {(checkIfGroovyManaged(clickedActiveDatabaseData) || !editable) &&
          !checkIfGroovyPlain(clickedActiveDatabaseData) &&
          clickedActiveDatabaseData?.name &&
          clickedActiveDatabaseData?.name !== "Plain Jdbc DataSource" &&
          clickedActiveDatabaseData?.name !== "Managed DataSource" && (
            <Col span={12}>
              <Form.Item
                {...(checkIfGroovyManaged(clickedActiveDatabaseData)
                  ? { name: "datasourceName" }
                  : {})}
                  htmlFor={null}
                label={[
                  t("datasource:DATASOURCE_NAME"),
                  <Tooltip title={t("datasource:DATASOURCE_NAME_TOOLTIP")}>
                    &nbsp;
                    <QuestionCircleOutlined
                      style={{ marginInlineStart: "5px", fontSize: "10px" }}
                    />
                  </Tooltip>,
                ]}
                rules={[
                  { required: true, message: t("datasource:PLEASE_ENTER_DATASOURCE_NAME") },
                ]}
                data-testid="hi-advanced-tab-datasource-name"
              >
                <Input id= {uuidv4()} placeholder={t("datasource:PLEASE_ENTER_DATASOURCE_NAME")} />
              </Form.Item>
            </Col>
          )}
        {clickedActiveDatabaseData.name !== "Managed DataSource" && (
          <>
            <Col
              span={checkIfGroovyManaged(clickedActiveDatabaseData) ? 12 : 13}
            >
              <Row>
                <Col span={editable ? 24 : 15}>
                  <Form.Item label={t("datasource:LOCATION")}>
                    <Input disabled value={fileBrowserFolder.path} />
                  </Form.Item>
                </Col>
                {!editable && (
                  <Col span={4}>
                    <Form.Item label=" ">
                      <Button
                        type="primary"
                        onClick={() =>
                          dispatch(fileBrowserActions.setShowFileBrowser(true))
                        }
                        icon={<FolderOpenOutlined />}
                      >
                        {t("datasource:BROWSE")}
                      </Button>
                    </Form.Item>
                  </Col>
                )}
              </Row>
            </Col>
            <Col span={24}>{!!isGroovy && renderEditorForGroovy()}</Col>
          </>
        )}
      </Row>
      {clickedActiveDatabaseData.classifier === "efwd" && (
        <Row gutter={16}>
          <Col span={24}>
            <Space>
              <Form.Item>
                <Button
                  loading={testConnClick}
                  type="primary"
                  htmlType="submit"
                  onClick={() =>
                    dispatch(
                      setButtonType({ type: "test", datasourceType: "efwd" })
                    )
                  }
                >
                  {t("datasource:TEST_CONNECTION")}
                </Button>
              </Form.Item>
              <Form.Item>
                <Button
                  loading={saveConnClick}
                  type="primary"
                  htmlType="submit"
                  onClick={() =>
                    dispatch(
                      setButtonType({ type: "save", datasourceType: "efwd" })
                    )
                  }
                >
                  {editable ? t("datasource:UPDATE_DATASOURCE") : t("datasource:SAVE_DATASOURCE")}
                </Button>
              </Form.Item>
            </Space>
          </Col>
        </Row>
      )}
      <Row>
        <HIFileBrowser
          contextMenuOptions={{
            append: false,
            options: [
              {
                name: t("datasource:USE_THIS_FOLDER"),
                types: ["folder"],
                icon: <EditOutlined />,
                callback: (rec) => {
                  dispatch(setFileBrowserFolder({ path: rec.path }));
                },
              },
            ],
          }}
        />
      </Row>
    </>
  );
};

export default DataSourceAdvancedFiles;
