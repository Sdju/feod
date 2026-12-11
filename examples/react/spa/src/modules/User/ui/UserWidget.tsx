import { Link } from "react-router-dom";
import { useUserStore } from "../store/user";
import "./UserWidget.scss";
export function UserWidget() {
  const { user } = useUserStore();
  return (
    <Link className="user-widget" to="/profile">
      <span className="user-widget__avatar">
        <img src={user.avatar} alt={user.name} />
      </span>
      <span className="user-widget__name">{user.name}</span>
    </Link>
  );
}
