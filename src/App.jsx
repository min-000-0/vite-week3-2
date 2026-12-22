import { useState, useEffect, useRef } from "react";
import * as bootstrap from "bootstrap";
import axios from "axios";

import "./assets/style.css";

const API_BASE = import.meta.env.VITE_API_BASE;
const API_PATH = import.meta.env.VITE_API_PATH;

/* 定義商品表單的初始資料，供新增、編輯及重置表單時共用 */
const INITIAL_TEMPLATE_DATA = {
  id: "",
  title: "",
  category: "",
  origin_price: "",
  price: "",
  unit: "",
  description: "",
  content: "",
  is_enabled: false,
  imageUrl: "",
  imagesUrl: [],
};

function App() {
  /* 管理登入驗證狀態 */
  const [isAuth, setIsAuth] = useState(false);

  /* 儲存登入表單資料 */
  const [formData, setFormData] = useState({
    username: "",
    password: "",
  });

  /* 記錄是否曾嘗試送出表單 */
  const [submitted, setSubmitted] = useState(false);

  /* 儲存商品列表 */
  const [products, setProducts] = useState([]);

  /* 商品表單資料模板 */
  const [templateData, setTemplateData] = useState(INITIAL_TEMPLATE_DATA);

  /* Modal 控制相關狀態 */
  const productModalRef = useRef(null);
  const [modalType, setModalType] = useState("");

  /* 更新登入表單欄位 */
  const handleInputChange = (e) => {
    const { value, name } = e.target;
    setFormData((preData) => ({
      ...preData,
      [name]: value,
    }));
  };

  /* 向 API 取得商品列表 */
  const getProduct = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/${API_PATH}/admin/products`);
      setProducts(res.data.products);
    } catch (error) {
      console.log(error.response);
    }
  };

  /* 送出登入表單 */
  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!formData.username.trim() || !formData.password.trim()) {
      return;
    }
    try {
      const res = await axios.post(`${API_BASE}/admin/signin`, formData);
      const { expired, token } = res.data;
      document.cookie = `hexToken=${token};expires=${new Date(expired).toUTCString()};`;
      axios.defaults.headers.common["Authorization"] = token;
      setIsAuth(true);
      getProduct();
    } catch (error) {
      setIsAuth(false);
      console.dir(error.response.data.message);
    }
  };

  /* 驗證目前登入狀態 */
  useEffect(() => {
    /* 從 Cookie 取得登入 Token */
    const token = document.cookie
      .split(";")
      .find((row) => row.trim().startsWith("hexToken="))
      ?.split("=")[1];

    /* 若有 Token，設定 Axios 的預設授權標頭 */
    if (token) {
      axios.defaults.headers.common.Authorization = token;
    }

    /* 向 API 驗證登入狀態 */
    const checkLogin = async () => {
      try {
        const res = await axios.post(`${API_BASE}/api/user/check`);
        console.log(res.data);
        setIsAuth(true);
        getProduct();
      } catch (error) {
        console.log(error.response?.data.message);
      }
    };

    checkLogin();
  }, []);

  /* 初始化商品 Modal */
  useEffect(() => {
    const modal = new bootstrap.Modal("#productModal", {
      keyboard: false,
    });

    productModalRef.current = modal;

    /* 元件卸載時清除 Modal 實例 */
    return () => {
      modal.dispose();
      productModalRef.current = null;
    };
  }, []);

  /* 開啟商品視窗 */
  const openProductModal = (type, products) => {
    /* 設定 Modal 類型並顯示 */
    setModalType(type);
    setTemplateData((prevData) => ({
      // ...prevData,
      ...INITIAL_TEMPLATE_DATA,
      ...products,
    }));
    productModalRef.current.show();
  };

  /* 關閉商品視窗 */
  const closeProductModal = () => {
    productModalRef.current.hide();
  };

  /* 商品表單輸入處理 */
  const handleModalInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTemplateData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  /* 商品表單圖片輸入處理 */
  const handleModalImageChange = (index, value) => {
    setTemplateData((pre) => {
      const newImages = [...pre.imagesUrl];
      newImages[index] = value;

      // 填寫最後一個空輸入框時，自動新增空白輸入框
      if (
        value !== "" &&
        index === newImages.length - 1 &&
        newImages.length < 5
      ) {
        newImages.push("");
      }

      // 清空輸入框時，移除最後的空白輸入框
      if (
        value === "" &&
        newImages.length > 1 &&
        newImages.at(-1) === "" &&
        newImages.at(-2) === ""
      ) {
        newImages.pop();
      }

      return {
        ...pre,
        imagesUrl: newImages,
      };
    });
  };

  /* 新增圖片按鈕邏輯 */
  const handleAddImage = () => {
    setTemplateData((pre) => {
      const newImages = [...pre.imagesUrl];
      newImages.push("");
      return {
        ...pre,
        imagesUrl: newImages,
      };
    });
  };

  /* 刪除圖片按鈕邏輯 */
  const handleDeleteImage = () => {
    setTemplateData((pre) => {
      const newImages = [...pre.imagesUrl];
      newImages.pop();
      return {
        ...pre,
        imagesUrl: newImages,
      };
    });
  };

  /* 更新產品邏輯 */
  const updateProduct = async (id) => {
    let url = `${API_BASE}/api/${API_PATH}/admin/product`;
    let method = "post";
    if (modalType === "edit") {
      url = `${API_BASE}/api/${API_PATH}/admin/product/${id}`;
      method = "put";
    }

    const productData = {
      data: {
        ...templateData,
        origin_price: Number(templateData.origin_price),
        price: Number(templateData.price),
        is_enabled: templateData.is_enabled ? 1 : 0,
        imagesUrl: [...templateData.imagesUrl.filter((url) => url !== "")],
      },
    };

    try {
      const res = await axios[method](url, productData);
      getProduct();
      closeProductModal();

      alert("產品新增成功！");
    } catch (error) {
      console.log(error.response?.data);
    }
  };

  /* 刪除商品邏輯 */
  const deleteProduct = async (id) => {
    try {
      const res = await axios.delete(
        `${API_BASE}/api/${API_PATH}/admin/product/${id}`,
      );
      console.log(res);
      alert("產品刪除成功！");
      closeProductModal();
      getProduct();
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <>
      {!isAuth ? (
        <div className="container login">
          <h1>請先登入</h1>
          <form
            className="form-floating"
            onSubmit={(e) => onSubmit(e)}
            noValidate
          >
            <div className="form-floating mb-3">
              <input
                type="email"
                className={`form-control ${submitted && !formData.username ? "is-invalid" : ""}`}
                name="username"
                placeholder="name@example.com"
                onChange={(e) => handleInputChange(e)}
                required
              />
              <label htmlFor="username">Email address</label>
              <div className="invalid-feedback text-start">請輸入帳號</div>
            </div>
            <div className="form-floating mb-3">
              <input
                type="password"
                className={`form-control ${submitted && !formData.password ? "is-invalid" : ""}`}
                name="password"
                placeholder="Password"
                onChange={(e) => handleInputChange(e)}
                required
              />
              <label htmlFor="password">Password</label>
              <div className="invalid-feedback text-start">請輸入密碼</div>
            </div>
            <button type="submit" className="btn btn-primary w-100">
              登入
            </button>
          </form>
        </div>
      ) : (
        <div className="container">
          <div className="text-end my-4">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openProductModal("create", INITIAL_TEMPLATE_DATA)}
            >
              建立新的商品
            </button>
          </div>
          <h2>商品列表</h2>
          <table className="table">
            <thead>
              <tr>
                <th>分類</th>
                <th>商品名稱</th>
                <th>原價</th>
                <th>售價</th>
                <th>是否啟用</th>
                <th>編輯</th>
              </tr>
            </thead>
            <tbody>
              {products.map((item) => (
                <tr key={item.id}>
                  <td>{item.category}</td>
                  <td>{item.title}</td>
                  <td>{item.origin_price}</td>
                  <td>{item.price}</td>
                  <td className={`${item.is_enabled && "text-success"}`}>
                    {item.is_enabled ? "啟用" : "未啟用"}
                  </td>
                  <td>
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => openProductModal("edit", item)}
                      >
                        編輯
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => openProductModal("delete", item)}
                      >
                        刪除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* 產品 modal */}
      <div
        className="modal fade"
        id="productModal"
        ref={productModalRef}
        tabIndex="-1"
        aria-labelledby="productModalLabel"
        aria-hidden="true"
      >
        <div className="modal-dialog modal-xl">
          <div className="modal-content">
            <div
              className={`modal-header bg-${modalType === "delete" ? "danger" : "dark"} text-white `}
            >
              <h5 className="modal-title" id="productModalLabel">
                <span>
                  {modalType === "delete"
                    ? "刪除"
                    : modalType === "edit"
                      ? "編輯"
                      : "新增"}
                  商品
                </span>
              </h5>
            </div>
            <div className="modal-body text-start">
              {modalType === "delete" ? (
                <p className="fs-4">
                  確定要刪除
                  <span className="text-danger">{templateData.title}</span>
                  嗎？
                </p>
              ) : (
                <div className="row">
                  {/* 左側圖片資訊 */}
                  <div className="col-sm-4 mb-4 mb-sm-0">
                    {/* 主圖 */}
                    <>
                      {/* 輸入框 */}
                      <div className="form-floating mb-3">
                        <input
                          id="floatingInput"
                          name="imageUrl"
                          type="text"
                          className="form-control"
                          placeholder="請輸入圖片連結"
                          value={templateData.imageUrl}
                          onChange={(e) => handleModalInputChange(e)}
                        />
                        <label htmlFor="floatingInput">圖片連結</label>
                      </div>
                      {/* 圖片 */}
                      {templateData.imageUrl && (
                        <img
                          className="img-fluid mb-3"
                          src={templateData.imageUrl}
                          alt="主商品圖"
                        />
                      )}
                    </>
                    {/* 副圖、按鈕 */}
                    <>
                      {/* 副圖 */}
                      {templateData.imagesUrl.map((url, index) => (
                        <div key={index} className=" mb-2">
                          <input
                            type="text"
                            className="form-control"
                            placeholder={`圖片網址${index + 1}`}
                            value={url}
                            onChange={(e) =>
                              handleModalImageChange(index, e.target.value)
                            }
                          />
                          {url && (
                            <img
                              className="img-fluid"
                              src={url}
                              alt={`副圖${index + 1}`}
                            />
                          )}
                        </div>
                      ))}
                      {/* 新增按鈕 */}
                      {templateData.imagesUrl.length < 5 &&
                        templateData.imagesUrl[
                          templateData.imagesUrl.length - 1
                        ] !== "" && (
                          <button
                            type="button"
                            className="btn btn-outline-primary w-100 mb-2 mb-lg-3"
                            onClick={() => handleAddImage()}
                          >
                            新增圖片
                          </button>
                        )}

                      {/* 刪除按鈕 */}
                      {templateData.imagesUrl.length >= 1 && (
                        <button
                          type="button"
                          className="btn btn-outline-danger w-100"
                          onClick={() => handleDeleteImage()}
                        >
                          刪除圖片
                        </button>
                      )}
                    </>
                  </div>

                  {/* 右側詳細資訊 */}
                  <div className="col-sm-8">
                    {/* 標題 */}
                    <div className="mb-3">
                      <label htmlFor="title" className="form-label">
                        標題
                      </label>
                      <input
                        id="title"
                        name="title"
                        type="text"
                        className="form-control"
                        placeholder="請輸入標題"
                        value={templateData.title}
                        onChange={(e) => handleModalInputChange(e)}
                      />
                    </div>
                    <div className="row row-cols-1 row-cols-sm-2">
                      {/* 分類 */}
                      <div className="col">
                        <div className="mb-3">
                          <label htmlFor="category" className="form-label">
                            分類
                          </label>
                          <input
                            id="category"
                            name="category"
                            type="text"
                            className="form-control"
                            placeholder="請輸入分類"
                            value={templateData.category}
                            onChange={(e) => handleModalInputChange(e)}
                          />
                        </div>
                      </div>
                      {/* 單位 */}
                      <div className="col">
                        <div className="mb-3">
                          <label htmlFor="unit" className="form-label">
                            單位
                          </label>
                          <input
                            id="unit"
                            name="unit"
                            type="text"
                            className="form-control"
                            placeholder="請輸入單位"
                            value={templateData.unit}
                            onChange={(e) => handleModalInputChange(e)}
                          />
                        </div>
                      </div>
                      {/* 原價 */}
                      <div className="col">
                        <div className="mb-3">
                          <label htmlFor="origin_price" className="form-label">
                            原價
                          </label>
                          <input
                            id="origin_price"
                            name="origin_price"
                            type="text"
                            className="form-control"
                            placeholder="請輸入原價"
                            value={templateData.origin_price}
                            onChange={(e) => handleModalInputChange(e)}
                          />
                        </div>
                      </div>
                      {/* 售價 */}
                      <div className="col">
                        <div className="mb-3">
                          <label htmlFor="price" className="form-label">
                            售價
                          </label>
                          <input
                            id="price"
                            name="price"
                            type="text"
                            className="form-control"
                            placeholder="請輸入售價"
                            value={templateData.price}
                            onChange={(e) => handleModalInputChange(e)}
                          />
                        </div>
                      </div>
                    </div>
                    <hr />
                    {/* 描述 */}
                    <div className="mb-3">
                      <label htmlFor="description" className="form-label">
                        描述
                      </label>
                      <textarea
                        id="description"
                        name="description"
                        className="form-control"
                        placeholder="請輸入商品描述"
                        value={templateData.description}
                        onChange={(e) => handleModalInputChange(e)}
                      ></textarea>
                    </div>
                    {/* 內容 */}
                    <div className="mb-3">
                      <label htmlFor="content" className="form-label">
                        內容
                      </label>
                      <textarea
                        id="content"
                        name="content"
                        className="form-control"
                        placeholder="請輸入說明內容"
                        value={templateData.content}
                        onChange={(e) => handleModalInputChange(e)}
                      ></textarea>
                    </div>
                    <hr />
                    {/* 啟用 */}
                    <div className="form-check">
                      <input
                        type="checkbox"
                        name="is_enabled"
                        id="is_enabled"
                        className="form-check-input"
                        checked={templateData.is_enabled}
                        onChange={(e) => handleModalInputChange(e)}
                      />
                      <label htmlFor="is_enabled" className="form-check-label">
                        是否啟用
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              {modalType === "delete" ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => deleteProduct(templateData.id)}
                >
                  刪除
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => updateProduct(templateData.id)}
                  >
                    確認
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => {
                      closeProductModal();
                    }}
                  >
                    取消
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
