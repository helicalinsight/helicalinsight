import { Button, Col, Drawer, Row, Spin } from 'antd';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRtlPlacement } from "../../../i18n/direction";

const isHTML = (content) => {
    const doc = new DOMParser().parseFromString(content, "text/html");
    return Array.from(doc.body.childNodes).some(node => node.nodeType === 1);
};

const EmailPreview = (props = {}) => {
    const { t } = useTranslation();
    const { onPreviewClick = () => { }, loading = false, data = {} } = props
    const [open, setOpen] = useState(false);

    const handleClick = () => {
        setOpen(true)
        onPreviewClick()
    }

    const renderValue = (key, value) => {
        if (Array.isArray(value)) {
            return (
                value?.length > 1 ? value?.join(", ") : value[0]
            );
        } else if (typeof value === "string" && key.toLowerCase() === "body") {
            return isHTML(value) ? (
                <div
                    dangerouslySetInnerHTML={{ __html: value }}
                />
            ) : (
                <p>{value}</p>
            );
        } else {
            return <span>{value}</span>;
        }
    };

    const renderItem = (key, label, value, testId) => {
        return <Row style={{ marginBottom: '16px' }} >
            <Col span={4}><strong>{label}</strong> :</Col>
            <Col span={12}>
                {renderValue(key, value)}
            </Col>
        </Row>
    }

    const DisplayContent = () => {
        return (
            <div>
                {renderItem('To', t('common:TO'), data?.recipients)}
                {renderItem('Subject', t('users:EMAIL_SUBJECT'), data?.subject)}
                {renderItem('Body', t('users:EMAIL_BODY'), data?.body)}
            </div>
        );
    };

    let popoverContent = null;

    if (loading) {
        popoverContent = (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
                <Spin />
            </div>
        )
    } else {
        if (data) {
            popoverContent = <DisplayContent />
        }
    }

    return (
        <div className='hi-email-preview-container'>
            <Drawer
                data-testid="hi-viewer-email-preview"
                title={<span>{t('users:EMAIL_PREVIEW')}</span>}
                placement={getRtlPlacement("right")}
                onClose={() => setOpen(false)}
                visible={open}
                width={500}
                zIndex={999}
                maskClosable={false}
            >
                {popoverContent}
            </Drawer>
            <Button
                type="primary"
                data-testid="hi-viewer-preview-email-button"
                style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignSelf: 'flex-end'
                }}
                onClick={handleClick}
            >
                {t('common:PREVIEW')}
            </Button>
        </div>
    )
}

export default EmailPreview