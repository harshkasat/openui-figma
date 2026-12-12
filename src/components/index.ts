import { ComponentRegistry } from "../core/ComponentRegistry";
import { Accordion, AccordionItem } from "./Accordion";
import { BarChart, Series } from "./BarChart";
import { Button } from "./Button";
import { Buttons } from "./Buttons";
import { Callout } from "./Callout";
import { Card } from "./Card";
import { CardHeader } from "./CardHeader";
import { CheckBoxGroup, CheckBoxItem } from "./CheckBoxGroup";
import { FollowUpBlock, FollowUpItem } from "./FollowUpBlock";
import { Form, FormControl, Label } from "./Form";
import { Input } from "./Input";
import { Modal } from "./Modal";
import { RadioGroup, RadioItem } from "./RadioGroup";
import { Select, SelectItem } from "./Select";
import { Separator } from "./Separator";
import { sliceComponents } from "./slices";
import { Slider } from "./Slider";
import { Stack } from "./Stack";
import { SwitchGroup, SwitchItem } from "./SwitchGroup";
import { Tabs, TabItem } from "./Tabs";
import { TextArea } from "./TextArea";
import { TextContent } from "./TextContent";

/** The base components, named and shaped like OpenUI's standard library (`openuiLibrary`). */
export const baseComponents = [
  Stack, Card, CardHeader, TextContent, Callout, Separator,
  Button, Buttons, FollowUpBlock, FollowUpItem,
  Form, FormControl, Label, Input, TextArea, Select, SelectItem, Slider,
  CheckBoxGroup, CheckBoxItem, RadioGroup, RadioItem, SwitchGroup, SwitchItem,
  Tabs, TabItem, Accordion, AccordionItem, Modal,
  BarChart, Series,
];

export {
  Accordion, AccordionItem, BarChart, Button, Buttons, Callout, Card, CardHeader, CheckBoxGroup,
  CheckBoxItem, FollowUpBlock, FollowUpItem, Form, FormControl, Input, Label, Modal, RadioGroup,
  RadioItem, Select, SelectItem, Separator, Series, Slider, Stack, SwitchGroup, SwitchItem, Tabs,
  TabItem, TextArea, TextContent,
};

/** A registry with every built-in component. `register()` more on the result to extend it. */
export function createDefaultRegistry(): ComponentRegistry {
  return (
    new ComponentRegistry("Stack")
      .register(...baseComponents, ...sliceComponents)
      // These two exist in the content folder as well; the base versions are the ones the form
      // validation and action tests cover.
      .register(Buttons, FollowUpBlock, FollowUpItem)
  );
}
