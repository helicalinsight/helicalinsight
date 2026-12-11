import React from 'react';
import { useTranslation } from 'react-i18next';

function JoinsPopover() {
    const { t } = useTranslation();
    return <div>
        <p>{t('metadata:JOINS_HELP_DRAG_DROP')}</p>
        <p>{t('metadata:JOINS_HELP_ORDER')}</p>
        <p>{t('metadata:JOINS_HELP_REORDER')}</p>
    </div>
}

export default JoinsPopover;
