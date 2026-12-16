


import React from "react";
import { themeColor } from "../theme/themeStyle";


const LoginLayout = props => {
    const {children} = props
    return (
        <div style = {{height: '100%', backgroundColor: themeColor("bg", '#e2f2fb')}}>
            {children}
        </div>
    )
}

export default LoginLayout

