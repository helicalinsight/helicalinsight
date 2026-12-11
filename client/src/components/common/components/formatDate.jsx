import moment from "moment";
import {
  LOCALIZATION_STORAGE_KEY,
  formatLocalizedDate,
  formatLocalizedDateTime,
} from "../../../i18n/localization";

const formatDate = (dateString, includeTime = true) => {
    console.log('includeTime', includeTime)
  try {
    const hasCustomLocalization =
      typeof window !== "undefined" &&
      window.localStorage &&
      Boolean(window.localStorage.getItem(LOCALIZATION_STORAGE_KEY));

    if (hasCustomLocalization) {
      return includeTime
        ? formatLocalizedDateTime(new Date(dateString))
        : formatLocalizedDate(new Date(dateString));
    }

    let dateFormat = "dddd, MMMM Do, YYYY, h:mm:ss a";
    if (!includeTime) dateFormat = "dddd, MMMM Do, YYYY";
    return moment(new Date(dateString)).format(dateFormat);
  } catch (error) {
    console.log('Error in formatDate function', error)
  }
};

export default formatDate;
