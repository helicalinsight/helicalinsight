import i18n from '../../../i18n';

/**
 * 
 * @param {name} metadata filename
 * @returns false if name is valid, else returns error message
 */
export const validateMetadataName = (name) => {
    if(name.length < 3){
        return i18n.t('metadata:METADATA_NAME_MIN_LENGTH')
    }
    if(name.length > 60){
        return i18n.t('metadata:METADATA_NAME_MAX_LENGTH')
    }
    if(!(/^\w[\w.\-&#+~]*/i).test(name)){
        return i18n.t('metadata:METADATA_NAME_INVALID')
    }
    return false
}