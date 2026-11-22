from app import store


class NotFound(Exception):
    pass


def get_order(user_id: int, order_id: int) -> dict:
    order = store.ORDERS.get(order_id)
    if order is None:
        raise NotFound(order_id)
    user = store.USERS[user_id]
    if order["owner_id"] != user_id and not user["is_admin"]:
        raise PermissionError("not your order")
    return order
