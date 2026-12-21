import RouteDetails from "../../../../components/routes/RouteDetails";

export default async function RouteDetailsPage({ params }) {
  const { slug } = await params;
  return <RouteDetails slug={slug} />;
}