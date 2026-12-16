import { useEffect } from "react";
import { useSelector } from "react-redux";
import { normalizeThemeIdentity } from "./themeIdentity";
import { setThemeIdentity } from "./themeService";

/**
 * Feeds the signed-in identity from the existing session state into the
 * theme service. Read-only: it does not dispatch, call APIs or change any
 * authentication state. Rendered inside the Redux Provider (src/app/app.js).
 *
 * - session loaded with a user  -> that user / organization is resolved
 * - session checked, no user,
 *   or the store was reset (logout) -> signed out: global default, and the
 *   cached identity is cleared so it cannot leak into the next session
 * - session still loading       -> keep the identity restored by the bootstrap
 */
const ThemeIdentitySync = () => {
  const user = useSelector((state) => state.app?.applicationSettingsData?.userData?.user);
  const settingsChecked = useSelector((state) => Boolean(state.app?.isApplicationSettingsServiceCheck));
  const logType = useSelector((state) => state.app?.logType);

  const name = user?.name || "";
  const organization = user?.organization || "";
  const rolesKey = Array.isArray(user?.roles) ? user.roles.join("|") : "";

  useEffect(() => {
    const identity = normalizeThemeIdentity(user);
    if (identity) {
      setThemeIdentity(identity);
    } else if (settingsChecked || logType) {
      setThemeIdentity(null);
    }
    // user is read through its primitive parts below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, organization, rolesKey, settingsChecked, logType]);

  return null;
};

export default ThemeIdentitySync;
