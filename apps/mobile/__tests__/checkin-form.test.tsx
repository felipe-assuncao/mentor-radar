import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { CheckinForm } from "../components/checkin-form";

describe("<CheckinForm />", () => {
  it("monta o check-in com matérias, questões e humor e envia", async () => {
    const onSubmit = jest.fn().mockResolvedValue("sent");
    await render(<CheckinForm date="2026-11-26" weakSubjects={["quimica"]} onSubmit={onSubmit} />);

    await fireEvent.press(screen.getByLabelText("Química"));
    await fireEvent.press(screen.getByLabelText("Mais 15 minutos de Química"));
    await fireEvent.press(screen.getByLabelText("Biologia"));
    expect(screen.getByTestId("total-minutes")).toHaveTextContent("2h15");

    await fireEvent.changeText(screen.getByLabelText("Questões feitas"), "30");
    await fireEvent.changeText(screen.getByLabelText("Questões certas"), "24");
    await fireEvent.press(screen.getByLabelText("Bom"));
    await fireEvent.press(screen.getByTestId("submit-checkin"));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      date: "2026-11-26",
      subjects: [
        { subject: "quimica", minutes: 75 },
        { subject: "biologia", minutes: 60 },
      ],
      questionsDone: 30,
      questionsCorrect: 24,
      mood: 4,
    });
    expect(await screen.findByText("Check-in registrado!")).toBeOnTheScreen();
  });

  it("exige escolher o humor", async () => {
    const onSubmit = jest.fn();
    await render(<CheckinForm date="2026-11-26" weakSubjects={[]} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByTestId("submit-checkin"));
    expect(await screen.findByText("Escolha como foi o seu dia.")).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("valida acertos maiores que o total de questões (mesmo schema do servidor)", async () => {
    const onSubmit = jest.fn();
    await render(<CheckinForm date="2026-11-26" weakSubjects={[]} onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByLabelText("Questões feitas"), "10");
    await fireEvent.changeText(screen.getByLabelText("Questões certas"), "12");
    await fireEvent.press(screen.getByLabelText("Ok"));
    await fireEvent.press(screen.getByTestId("submit-checkin"));
    expect(
      await screen.findByText("Acertos não podem passar do total de questões"),
    ).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("informa quando o check-in ficou salvo offline", async () => {
    await render(
      <CheckinForm
        date="2026-11-26"
        weakSubjects={[]}
        onSubmit={() => Promise.resolve("queued")}
      />,
    );
    await fireEvent.press(screen.getByLabelText("Ótimo"));
    await fireEvent.press(screen.getByTestId("submit-checkin"));
    expect(await screen.findByText("Salvo no aparelho")).toBeOnTheScreen();
  });
});
