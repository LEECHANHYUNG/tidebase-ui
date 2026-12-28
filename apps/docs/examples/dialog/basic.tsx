import { Button } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";

export default function DialogBasic() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="subtle" tone="neutral">
            예산 안내
          </Button>
        }
      />
      <DialogContent>
        <DialogTitle>예산은 매달 새로 시작해요</DialogTitle>
        <DialogClose />
        <DialogDescription>남은 돈은 다음 달로 넘어가지 않아요.</DialogDescription>
        <DialogActions>
          <DialogClose render={<Button>확인</Button>} />
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
