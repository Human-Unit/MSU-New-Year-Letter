"use client";
import dynamic from "next/dynamic";
import "./builder.css";
const Loader = dynamic(() => import("./Studio"), {
  ssr: false,
  loading: () => (
    <p className="opening" role="status">
      Загружаем холст…
    </p>
  ),
});
export default Loader;
