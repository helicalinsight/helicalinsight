import { Col, Row, Typography, Image } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import HILoginForm from './hi-loginForm/hi-loginForm';
import HISamlLogin from './hi-samlLogin/hi-samlLogin';
import LanguageSwitcher from '../common/LanguageSwitcher';
import './hi-loginPage.scss';

const { Title, Paragraph } = Typography;

function HILoginPage({ defaultAdmin, defaultUser }) {
	const [ isNormalLoginForm, setIsNormalLoginForm ] = useState(true);
	const { t } = useTranslation();

	const loginLogo = (
		<div className="login-logo-container">
			<Image
				height="32px"
				width="60px"
				className="login-form-logo"
				preview={false}
				src="images/hi-loginPageImages/logo.svg"
				alt="logo"
			/>
			<Paragraph className="login-form-logo-text">
				{t('auth:ENTERPRISE_LINE1')} <br /> {t('auth:ENTERPRISE_LINE2')}
			</Paragraph>
		</div>
	);

	return (
		<div data-testid = "hi-login-index-page" className="login-page-wrapper">
			<div className="login-language-switcher" style={{ position: 'absolute', top: 12, insetInlineEnd: 16, zIndex: 10 }}>
				<LanguageSwitcher size="middle" />
			</div>
			<Row justify="center" className="login-page">
				<Col xs={24} lg={8} className="form-wrapper">
					{isNormalLoginForm ? (
						<HILoginForm
							loginLogo={loginLogo}
							setIsNormalLoginForm={setIsNormalLoginForm}
							defaultAdmin={defaultAdmin}
							defaultUser={defaultUser}
						/>
					) : (
						<HISamlLogin loginLogo={loginLogo} setIsNormalLoginForm={setIsNormalLoginForm} />
					)}
				</Col>
				<Col xs={24} lg={16} className="login-page-placeholder">
					<Image
						height="100%"
						width="100%"
						preview={false}
						src="images/hi-loginPageImages/log_placeholder.png"
					/>
					<Title className="login-page-text">{t('auth:TAGLINE')}</Title>
				</Col>
			</Row>
		</div>
	);
}

export { HILoginPage };
