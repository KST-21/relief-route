import { redirect } from "next/navigation";

export const instant = false;

const Home = () => {
  redirect("/dashboard");
};

export default Home;
