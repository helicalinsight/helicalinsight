import { Row, Col, Image, Typography, Button, Card, Skeleton } from "antd";
import { useTranslation } from "react-i18next";
import { useSelector, useDispatch } from "react-redux";
import { useEffect } from "react";
import "../index.scss";
import notify from "../../../../hi-notifications/notify";
import { getProductData } from "../utils/getProductInformationApi";
import { getDaysLeftBeforeExpiry } from "../utils/getDaysLeftBeforeExpiry";
import CustomSkeletonLicenseCard from "../../../../common/custom-icons/CustomSkeletons/CustomSkeletonLicenseCard";

const { Text } = Typography;

const HILicenseCard = () => {
  const { t } = useTranslation();
  const productData = useSelector((state) => state.admin?.productData);

  const isFetched = useSelector((state) => state.admin?.isFetched?.productData);
  const metaInfo = useSelector((state) => (state.app.applicationSettingsData.meta || {}));
  const licence = metaInfo?.licenseType;

  const dispatch = useDispatch();
  const Notify = notify(dispatch);
  useEffect(() => {
    getProductData({ isFetched, dispatch, Notify });
  }, []);
  const { applicationSettingsData } = useSelector((state) => state.app);

  const daysLeft = applicationSettingsData?.license?.remainingDays;

  return (
    <>
      {!isFetched ? (
        <>
          <CustomSkeletonLicenseCard />
        </>
      ) : (
        <Card
          size="small"
          title={t("admin:LICENSE_DETAILS")}
          hoverable={isFetched}
          className="hi-overview hi-overview-border-box hi-height-30 hi-license-details"
        >
          <Row className="hi-overview-padding-3">
            <Col xs={24} lg={8}>
              <Image
                preview={false}
                className="hi-overview-image"
                height={115}
                width={115}
                src="images/hi-adminPageImages/license.svg"
              />
            </Col>
            <Col xs={24} lg={16}>
              <Typography>
                <Row className="hi-ellipses">
                  <Col span={24}>
                    <Text ellipsis="true">
                      {productData["Product Name"]} : {productData["Version"]}
                      <Text
                        ellipsis="true"
                        copyable={{
                          text: productData["Version"],
                          tooltips: [t("admin:COPY_VERSION_DETAILS"), t("common:COPIED")],
                        }}
                      />
                    </Text>
                  </Col>
                  <Col span={24}>
                    <Text ellipsis="true">
                      {t("admin:BUILD")} : {productData["Build"]}
                      <Text
                        copyable={{
                          text: productData["Build"],
                          tooltips: [t("admin:COPY_BUILD_DETAILS"), t("common:COPIED")],
                        }}
                      />
                    </Text>
                  </Col>
                  {licence && <Col span={24}>
                    <Text ellipsis="true">
                      {t("admin:LICENSE_TYPE")} : {productData["License Type"]}
                    </Text>
                  </Col>}
                  {licence && <Col span={24}>
                    <Text ellipsis="true">
                      {t("admin:EXPIRATION_DATE")} :{" "}
                      {`${productData["Expiration"]} ${daysLeft
                        ? `( ${daysLeft} ${daysLeft > 1 ? t("admin:DAYS_LEFT") : t("admin:DAY_LEFT")
                        } )`
                        : ""
                        }`}
                    </Text>
                  </Col>}
                  <Col span={24}>
                    <Button
                      href="http://www.helicalinsight.com/upgrade/"
                      type="primary"
                      target="_blank"
                      className="hi-upgrade-btn"
                    >
                      {t("admin:UPGRADE")}
                    </Button>
                  </Col>
                </Row>
              </Typography>
            </Col>
          </Row>
        </Card>
      )
      }
    </>
  )
}


export { HILicenseCard };
