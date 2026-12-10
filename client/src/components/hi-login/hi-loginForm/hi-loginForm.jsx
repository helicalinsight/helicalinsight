import { Form, Input, Button, Row, Col, Typography, Image, Radio, Space } from 'antd';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { loginValidations } from '../../../utils/validations';
import { useHistory, useLocation } from 'react-router-dom';
import { loginHandlers } from '../helperMethods';
import actionTypes from '../../../redux/actions/actionTypes';

const { Paragraph } = Typography;
const { NORMAL_LOGIN } = actionTypes;

export function credentialsValidator(credentials) {
	const { username = undefined, password = undefined, organization = undefined } = credentials;
	if (username === undefined || password === undefined || organization === undefined) {
		return 0;
	} else {
		return 1;
	}
}

function HILoginForm({ defaultAdmin, defaultUser, loginLogo, setIsNormalLoginForm }) {
	const { t } = useTranslation();
	const [form] = Form.useForm();
	const { nxtRoute, applicationSettingsData, activeRoute, isAuthenticated } = useSelector((state) => state.app);
	const dispatch = useDispatch();
	const history = useHistory();
	const { location: historyLocation } = history;
	const { pathname: historyPathname } = historyLocation;
	const location = useLocation();
	const { pathname } = location;

	function loginHandler(credentials) {
		credentialsValidator(credentials) &&
			loginHandlers({
				urlPath: historyPathname,
				userDetails: { ...credentials },
				dispatch,
				nxtRoute,
				pathname,
				logType: NORMAL_LOGIN,
				activeRoute,
				isAuthenticated,
				history,
				successNotification: applicationSettingsData?.settings?.successNotification,
			})
	}

	return (
		<Form data-testid="hi-login-form" className="main-login-form" layout="vertical" initialValues={{ username: '', password: '', organization: '' }}
			form={form} autoComplete="off" onFinish={loginHandler}>
			{loginLogo}
			<Form.Item className="login-form-item" label={t('auth:ORGANIZATION_NAME')} name="organization">
				<Input
					addonBefore={
						<Image
							height="15px"
							width="15px"
							className="org-logo"
							preview={false}
							src="images/hi-loginPageImages/org.png"
							alt={t('auth:ORG_ALT')}
						/>
					}
				/>
			</Form.Item>
			<Form.Item
				autoFocus
				className="login-form-item"
				label={t('auth:USER_NAME')}
				name="username"
				rules={[{ validator: loginValidations }]}
			// validateTrigger="onFinish"
			>
				<Input
					addonBefore={
						<Image
							height="15px"
							width="15px"
							className="user-logo"
							preview={false}
							src="images/hi-loginPageImages/user.png"
							alt={t('auth:USER_ALT')}
						/>
					}
				/>
			</Form.Item>
			<Form.Item
				className="login-form-item"
				label={t('auth:PASSWORD')}
				name="password"
				rules={[{ validator: loginValidations }]}
			// validateTrigger="onFinish"
			>
				<Input.Password
					addonBefore={
						<Image
							height="15px"
							width="15px"
							className="password-logo"
							preview={false}
							src="images/hi-loginPageImages/pass.png"
							alt={t('auth:PASSWORD_ALT')}
						/>
					}
				/>
			</Form.Item>
			<Form.Item className="login-form-item login-btn">
				<Button type="primary" htmlType="submit">
					{t('auth:LOG_IN')}
				</Button>
			</Form.Item>
			{!applicationSettingsData?.hideDefaultLoginButtons && <Row justify="space-around" className="login-form-actions" gutter={5}>
				<Col>
					<Button
						className="login-form-admin-action"
						onClick={() => {
							form.setFieldsValue({ username: 'hiadmin', password: 'hiadmin', organization: '' });
							setTimeout(() => {
								// process.env.NODE_ENV === 'development'
								// ? defaultAdmin()
								loginHandler({ username: 'hiadmin', password: 'hiadmin', organization: '' });
							}, 500);
						}}
					>
						<Image
							height="35px"
							width="35px"
							className="login-form-img-responsive"
							preview={false}
							src="images/hi-loginPageImages/admin_signin.png"
							alt={t('auth:ADMIN_ALT')}
						/>
						<Paragraph className="action-text">
							{t('auth:DEFAULT_ADMIN_LINE1')} <br /> {t('auth:DEFAULT_ADMIN_LINE2')}
						</Paragraph>
					</Button>
				</Col>
				<Col>
					<Button
						className="login-form-user-action"
						onClick={() => {
							form.setFieldsValue({ username: 'hiuser', password: 'hiuser', organization: '' });
							setTimeout(() => {
								// process.env.NODE_ENV === 'development'
								// 	? defaultUser()
								loginHandler({ username: 'hiuser', password: 'hiuser', organization: '' });
							}, 500);
						}}
					>
						<Image
							height="35px"
							width="35px"
							className="login-form-img-responsive"
							preview={false}
							src="images/hi-loginPageImages/user_signin.png"
							alt={t('auth:USER_ALT')}
						/>
						<Paragraph className="action-text">
							{t('auth:DEFAULT_USER_LINE1')} <br /> {t('auth:DEFAULT_USER_LINE2')}
						</Paragraph>
					</Button>
				</Col>
			</Row>}
			{applicationSettingsData.userData.saml?.enabled && (
				<div className="login-form-item">
					<a
						className="login-form-saml-link"
						onClick={() => {
							setIsNormalLoginForm(false);
						}}
					>
						{t('auth:LOG_IN_WITH_SAML')}
					</a>
				</div>
			)}
		</Form>
	);
}

export default HILoginForm;
