import i18n from '../../../../../i18n';

export const emptyValidation = 'Please fill out this field.';
export const radioButton = 'radio-button';
export const radioEmptyValidtion = 'Please pick an item!';

export const securityValidations = (rule, value = '', edit) => {
	if (rule.field === 'Expression Name') {
		if (!(value.length && /^\w(\*|\[|\]|\w|\.|'|\$|\(|\)|_|-| )*$/.test(value) && value.length <= 100)) {
			return Promise.reject(
				new Error(
					i18n.t('metadata:INVALID_EXPRESSION_NAME')
				)
			);
		}
	} else if ([ 'Condition', 'Filter' ].includes(rule.field)) {
		return Promise.reject(
			new Error(
				rule.field === 'Condition'
					? i18n.t('metadata:ENTER_CONDITION_EXPRESSION')
					: i18n.t('metadata:ENTER_FILTER_EXPRESSION')
			)
		);
	} else if (rule.field === 'Entity Names') {
		if (!value) {
			return Promise.reject(
				new Error(
					edit
						? i18n.t('metadata:SELECT_ENTITY_ADD_MORE')
						: i18n.t('metadata:SELECT_ENTITY_TO_APPLY_SECURITY_SHORT')
				)
			);
		}
	}
	return Promise.resolve(null);
};
