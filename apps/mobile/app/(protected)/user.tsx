import { PageWrapper } from "~app/components/page-wrapper";
import { UserScreen } from "~app/features/user/user-screen";
import { useReceiptExport } from "~mobile/hooks/use-receipt-export";

const Wrapper = () => (
	<PageWrapper>
		<UserScreen exportReceipts={useReceiptExport()} />
	</PageWrapper>
);

export default Wrapper;
