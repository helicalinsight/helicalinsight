import { themeColor } from "../../../../../theme/themeStyle";

const ErrorArea = ({ message }) => {
    return (
      <div style={{ height: "100%", backgroundColor: themeColor("bg", "#f1f1f1"), fontWeight: 800, padding: "0 5px" }}>
        {message}
      </div>
    );
  };

export default ErrorArea